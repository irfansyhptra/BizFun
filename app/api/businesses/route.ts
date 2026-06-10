import { NextRequest, NextResponse } from "next/server";
import { BusinessEntity } from "@/lib/models/BusinessEntity";
import dbConnect from "@/lib/mongodb/client";

export const runtime = "nodejs";

/**
 * GET /api/businesses
 * List all Business_Entity records with filtering and pagination
 */
export async function GET(request: NextRequest) {
  try {
    await dbConnect();

    const searchParams = request.nextUrl.searchParams;
    const industryCategory = searchParams.get("industryCategory");
    const businessType = searchParams.get("businessType");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);
    const skip = (page - 1) * limit;

    const search = searchParams.get("search");

    // Build filter query
    const filter: Record<string, any> = {};
    if (industryCategory) filter.industryCategory = industryCategory;
    if (businessType) filter.businessType = businessType;
    if (search) {
      filter.$text = { $search: search };
    }

    const [businesses, total] = await Promise.all([
      BusinessEntity.find(filter)
        .populate("userId", "name email kycStatus")
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .lean(),
      BusinessEntity.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      data: businesses,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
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
