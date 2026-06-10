import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * GET /api/auth/register/pengusaha
 * @deprecated Use /api/auth/register/umkm instead
 * Redirects to new UMKM registration endpoint with 307 temporary redirect
 */
export async function GET(request: NextRequest) {
  console.warn(
    "[DEPRECATED] GET /api/auth/register/pengusaha called. Use /api/auth/register/umkm instead."
  );

  return NextResponse.redirect(
    new URL("/api/auth/register/umkm", request.url),
    {
      status: 307,
      headers: {
        "X-Deprecated-Route": "/api/auth/register/pengusaha",
        "X-New-Route": "/api/auth/register/umkm",
        "X-Deprecation-Message":
          "This endpoint is deprecated. Please use /api/auth/register/umkm",
      },
    }
  );
}

/**
 * POST /api/auth/register/pengusaha
 * @deprecated Use /api/auth/register/umkm instead
 */
export async function POST(request: NextRequest) {
  console.warn(
    "[DEPRECATED] POST /api/auth/register/pengusaha called. Use /api/auth/register/umkm instead."
  );

  return NextResponse.redirect(
    new URL("/api/auth/register/umkm", request.url),
    {
      status: 307,
      headers: {
        "X-Deprecated-Route": "/api/auth/register/pengusaha",
        "X-New-Route": "/api/auth/register/umkm",
        "X-Deprecation-Message":
          "This endpoint is deprecated. Please use /api/auth/register/umkm",
      },
    }
  );
}