import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * GET /api/farmers
 * @deprecated Use /api/businesses instead
 * Redirects to new businesses endpoint with 307 temporary redirect
 */
export async function GET(request: NextRequest) {
  console.warn(
    "[DEPRECATED] GET /api/farmers called. Use /api/businesses instead."
  );

  // Preserve query parameters
  const newUrl = new URL("/api/businesses", request.url);
  request.nextUrl.searchParams.forEach((value, key) => {
    newUrl.searchParams.set(key, value);
  });

  return NextResponse.redirect(newUrl, {
    status: 307,
    headers: {
      "X-Deprecated-Route": "/api/farmers",
      "X-New-Route": "/api/businesses",
      "X-Deprecation-Message":
        "This endpoint is deprecated. Please use /api/businesses",
    },
  });
}
