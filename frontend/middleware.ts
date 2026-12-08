import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Routes that don't require authentication
const PUBLIC_PATHS = [
  "/login",
  "/otp",
  "/sso",
  "/unauthorized",
  "/logout",
];

export function middleware(request: NextRequest) {
  const { pathname, basePath, href } = request.nextUrl;

  console.log("========== MIDDLEWARE ==========");
  console.log("href:", href);
  console.log("pathname:", pathname);
  console.log("basePath:", basePath);
  console.log("auth_token exists:", !!request.cookies.get("auth_token"));

  // Allow Next.js internals, static files, and API routes through
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/favicon")
  ) {
    console.log("Skipping internal route");
    return NextResponse.next();
  }

  // Allow public (unauthenticated) routes through
  const normalizedPath = pathname.startsWith(basePath)
  ? pathname.slice(basePath.length) || "/"
  : pathname;
  const isPublic = PUBLIC_PATHS.some((p) =>
  normalizedPath.startsWith(p)
);

  console.log("isPublic:", isPublic);

  if (isPublic) {
    console.log("Public route allowed");
    return NextResponse.next();
  }

  // Check for auth token in cookie (duplicated from localStorage on login)
  const token = request.cookies.get("auth_token")?.value;

  if (!token) {
    console.log("No token, redirecting to login");

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";

    console.log("Redirect URL:", loginUrl.toString());

    return NextResponse.redirect(loginUrl);
  }

  console.log("Authenticated, continuing");
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};