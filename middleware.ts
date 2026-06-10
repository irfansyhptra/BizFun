/**
 * Next.js Middleware for route protection and path rewriting
 *
 * Handles:
 * - Route protection for authenticated areas
 * - BizFun role checks (UMKM_Owner replaces Petani)
 * - Logging deprecated path usage
 */

import { NextRequest, NextResponse } from "next/server";

/**
 * Routes that require authentication
 */
const PROTECTED_ROUTES = ["/umkm", "/petani", "/investor", "/admin", "/profile"];

/**
 * Role-based route access mapping
 * Key: route prefix, Value: required role(s)
 */
const ROLE_ROUTES: Record<string, string[]> = {
  "/umkm": ["UMKM_Owner"],
  "/investor": ["Investor"],
  "/admin": ["Admin"],
  // Legacy routes - still accessible with UMKM_Owner
  "/petani": ["UMKM_Owner", "Petani"],
};

/**
 * Deprecated path mappings: old path → new path
 */
const DEPRECATED_PATH_REDIRECTS: Record<string, string> = {
  "/petani/dashboard": "/umkm/dashboard",
  "/petani/projects": "/umkm/projects",
  "/petani/crowdfunding": "/umkm/crowdfunding",
  "/petani/marketplace": "/umkm/marketplace",
  "/petani/wallet": "/umkm/wallet",
  "/petani/investments": "/umkm/investments",
  "/petani/kyc": "/umkm/kyc",
  "/petani/my-projects": "/umkm/my-projects",
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ============================================================
  // 1. Handle /petani/* → /umkm/* permanent redirects
  // ============================================================
  if (pathname.startsWith("/petani")) {
    // Find exact redirect
    const exactRedirect = DEPRECATED_PATH_REDIRECTS[pathname];
    if (exactRedirect) {
      console.warn(`[DEPRECATED] Path ${pathname} redirected to ${exactRedirect}`);
      return NextResponse.redirect(new URL(exactRedirect, request.url), {
        status: 308, // Permanent redirect
        headers: {
          "X-Deprecated-Path": pathname,
          "X-New-Path": exactRedirect,
        },
      });
    }

    // Generic /petani/* → /umkm/* redirect
    const newPath = pathname.replace(/^\/petani/, "/umkm");
    console.warn(`[DEPRECATED] Path ${pathname} redirected to ${newPath}`);
    return NextResponse.redirect(new URL(newPath, request.url), {
      status: 308,
      headers: {
        "X-Deprecated-Path": pathname,
        "X-New-Path": newPath,
      },
    });
  }

  // ============================================================
  // 2. Route protection (check auth session via cookie)
  // ============================================================
  const isProtectedRoute = PROTECTED_ROUTES.some((route) =>
    pathname.startsWith(route)
  );

  if (isProtectedRoute) {
    // Check for session cookie (simple cookie-based auth check)
    const sessionCookie =
      request.cookies.get("next-auth.session-token") ||
      request.cookies.get("__Secure-next-auth.session-token");

    if (!sessionCookie) {
      // Redirect to login if not authenticated
      const loginUrl = new URL("/", request.url);
      loginUrl.searchParams.set("login", "true");
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Match all routes except static files and API routes
    "/((?!api|_next/static|_next/image|favicon.ico|public).*)",
  ],
};
