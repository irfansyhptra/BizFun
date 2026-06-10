import { NextRequest, NextResponse } from "next/server";
import { getUmkmDashboardData } from "@/lib/services/umkm-dashboard.service";

export const runtime = "nodejs";

/**
 * GET /api/umkm/dashboard
 * Get UMKM dashboard data for the authenticated user
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get("userId") || undefined;

    const data = await getUmkmDashboardData(userId);

    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data dashboard UMKM",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
