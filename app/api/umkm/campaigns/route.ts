import { NextRequest, NextResponse } from "next/server";
import { Campaign } from "@/lib/models/Campaign";
import { User } from "@/lib/models/User";
import dbConnect from "@/lib/mongodb/client";

export const runtime = "nodejs";

type CampaignActivityPayload = {
  items?: Array<{ total?: number | string }>;
};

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

    const filter: Record<string, unknown> = { ownerId };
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

export async function POST(request: Request) {
  try {
    await dbConnect();
    const body = await request.json();

    const calculatedTargetAmount = ((body.activities || []) as CampaignActivityPayload[]).reduce((sum: number, activity) => {
      const itemsTotal = (activity.items || []).reduce(
        (itemSum: number, item) => itemSum + (Number(item.total) || 0),
        0
      );
      return sum + itemsTotal;
    }, 0);

    if (body.status === "Funding") {
      if (!body.investmentTerms?.fundingDeadline) {
        return NextResponse.json(
          { success: false, message: "Batas Waktu Pendanaan harus diisi" },
          { status: 400 }
        );
      }

      const deadlineDate = new Date(body.investmentTerms.fundingDeadline);
      const maxDate = new Date();
      maxDate.setDate(maxDate.getDate() + 60);

      if (deadlineDate > maxDate) {
        return NextResponse.json(
          { success: false, message: "Batas Waktu Pendanaan maksimal 2 bulan (60 hari)" },
          { status: 400 }
        );
      }
    }

    let ownerId = body.ownerId;
    if (!ownerId) {
      const owner = await User.findOne({ role: { $in: ["UMKM_Owner", "Petani"] } }).sort({ createdAt: -1 });
      ownerId = owner?._id;
    }

    const newCampaign = await Campaign.create({
      title: body.title,
      description: body.description || `Proyek crowdfunding UMKM: ${body.title}`,
      businessCategory: body.businessCategory || body.commodity,
      projectScale: body.projectScale || body.landArea,
      expectedOutcome: body.expectedOutcome || body.targetHarvest,
      commodity: body.commodity || body.businessCategory,
      landArea: Number(body.landArea) || 0,
      locationGPS: body.locationGPS,
      targetHarvest: body.targetHarvest || body.expectedOutcome,
      bannerUrl: body.bannerUrl,
      ownerId,
      farmerId: ownerId,
      targetAmount: calculatedTargetAmount > 0 ? calculatedTargetAmount : Number(body.targetAmount || 0),
      currentAmount: 0,
      status: body.status || "Draft",
      investmentTerms: body.investmentTerms,
      returnSimulation: body.returnSimulation,
      activities: body.activities || [],
    });

    return NextResponse.json({ success: true, data: newCampaign }, { status: 201 });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: "Gagal membuat proyek UMKM",
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}
