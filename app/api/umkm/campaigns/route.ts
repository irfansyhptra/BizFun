import { NextRequest, NextResponse } from "next/server";
import { Campaign } from "@/lib/models/Campaign";
import dbConnect from "@/lib/mongodb/client";

export const runtime = "nodejs";

/**
 * GET /api/umkm/campaigns
 * Get campaigns for logged-in UMKM_Owner
 */
export async function GET(request: NextRequest) {
  try {
    await dbConnect();

    const searchParams = request.nextUrl.searchParams;
    const ownerId = searchParams.get("ownerId");
    const status = searchParams.get("status");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);
    const skip = (page - 1) * limit;

    if (!ownerId) {
      return NextResponse.json(
        { success: false, error: "ownerId is required" },
        { status: 400 }
      );
    }

    const search = searchParams.get("search");
    const businessCategory = searchParams.get("businessCategory");
    const projectScale = searchParams.get("projectScale");

    const filter: Record<string, any> = { ownerId };
    if (status) filter.status = status;
    if (businessCategory) filter.businessCategory = businessCategory;
    if (projectScale) filter.projectScale = projectScale;
    if (search) {
      filter.$text = { $search: search };
    }

    const [campaigns, total] = await Promise.all([
      Campaign.find(filter)
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .select("title description businessCategory projectScale expectedOutcome status targetAmount currentAmount createdAt")
        .lean(),
      Campaign.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      data: campaigns,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}
