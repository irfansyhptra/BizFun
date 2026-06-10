import { NextRequest, NextResponse } from "next/server";
import { BusinessEntity } from "@/lib/models/BusinessEntity";
import dbConnect from "@/lib/mongodb/client";

export const runtime = "nodejs";

/**
 * GET /api/businesses/[id]
 * Get a single Business_Entity by ID
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await dbConnect();

    const { id } = await params;

    const business = await BusinessEntity.findById(id)
      .populate("userId", "name email kycStatus phone address createdAt")
      .lean();

    if (!business) {
      return NextResponse.json(
        { success: false, error: "Business not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: business,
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
