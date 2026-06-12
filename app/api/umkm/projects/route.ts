import { NextRequest, NextResponse } from "next/server";
import { BusinessProject } from "@/lib/models/BusinessProject";
import { Campaign } from "@/lib/models/Campaign";
import dbConnect from "@/lib/mongodb/client";

export const runtime = "nodejs";

type ProjectListItem = {
  _id: string;
  id: string;
  projectId: string;
  title: string;
  businessCategory: string;
  status: "Draft" | "Funding" | "In_Progress" | "Completed" | "Cancelled" | "Failed";
  fundingGoal: number;
  currentFunding: string;
  progress: number;
  progressPercentage: number;
  createdAt: Date | string;
  source: "campaign" | "business_project";
  completionDate?: string;
  trackingId?: string;
};

function parseCurrencyNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;

  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

function formatRupiahNumber(value: unknown): string {
  return new Intl.NumberFormat("id-ID").format(parseCurrencyNumber(value));
}

function getCampaignProjectId(id: unknown): string {
  const rawId = String(id || "");
  return `CMP-${rawId.slice(-6).toUpperCase() || "UMKM"}`;
}

function calculateProgress(currentAmount: unknown, targetAmount: unknown): number {
  const current = parseCurrencyNumber(currentAmount);
  const target = parseCurrencyNumber(targetAmount);

  if (target <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((current / target) * 100)));
}

/**
 * Generate next available BIZ-XXX project ID
 */
async function generateProjectId(): Promise<string> {
  const lastProject = await BusinessProject.findOne()
    .sort({ projectId: -1 })
    .select("projectId")
    .lean();

  if (!lastProject || !lastProject.projectId) {
    return "BIZ-001";
  }

  const match = lastProject.projectId.match(/^BIZ-(\d+)$/);
  if (!match) return "BIZ-001";

  const nextNum = parseInt(match[1], 10) + 1;
  return `BIZ-${String(nextNum).padStart(3, "0")}`;
}

/**
 * GET /api/umkm/projects
 * Get all business projects for a specific UMKM owner
 */
export async function GET(request: NextRequest) {
  try {
    await dbConnect();

    const searchParams = request.nextUrl.searchParams;
    const ownerId = searchParams.get("ownerId");
    const statuses = searchParams.getAll("status").filter(Boolean);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);
    const skip = (page - 1) * limit;

    const businessProjectFilter: Record<string, any> = {};
    if (ownerId) businessProjectFilter.ownerId = ownerId;
    if (statuses.length > 0) businessProjectFilter.status = { $in: statuses };

    const campaignFilter: Record<string, any> = {};
    if (ownerId) {
      campaignFilter.$or = [{ ownerId }, { farmerId: ownerId }];
    }
    if (statuses.length > 0) {
      campaignFilter.status = { $in: statuses };
    }

    const [businessProjects, campaigns] = await Promise.all([
      BusinessProject.find(businessProjectFilter)
        .sort({ createdAt: -1 })
        .lean(),
      Campaign.find(campaignFilter)
        .select("title businessCategory commodity status targetAmount currentAmount createdAt ownerId farmerId")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const businessProjectItems: ProjectListItem[] = businessProjects.map((project) => ({
      ...project,
      _id: String(project._id),
      id: String(project._id),
      projectId: project.projectId,
      title: project.title,
      businessCategory: project.businessCategory || "UMKM",
      status: project.status,
      fundingGoal: parseCurrencyNumber(project.fundingGoal),
      currentFunding: formatRupiahNumber(project.currentFunding),
      progress: Math.min(100, Math.max(0, Number(project.progress) || 0)),
      progressPercentage: Math.min(100, Math.max(0, Number(project.progress) || 0)),
      createdAt: project.createdAt,
      source: "business_project",
    }));

    const campaignItems: ProjectListItem[] = campaigns.map((campaign) => {
      const progress = calculateProgress(campaign.currentAmount, campaign.targetAmount);

      return {
        _id: String(campaign._id),
        id: String(campaign._id),
        projectId: getCampaignProjectId(campaign._id),
        title: campaign.title,
        businessCategory: campaign.businessCategory || campaign.commodity || "UMKM",
        status: campaign.status,
        fundingGoal: parseCurrencyNumber(campaign.targetAmount),
        currentFunding: formatRupiahNumber(campaign.currentAmount),
        progress,
        progressPercentage: progress,
        createdAt: campaign.createdAt,
        source: "campaign",
      };
    });

    const allProjects = [...campaignItems, ...businessProjectItems].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const projectsWithProgress = allProjects.slice(skip, skip + limit);

    return NextResponse.json({
      success: true,
      data: projectsWithProgress,
      pagination: {
        page,
        limit,
        total: allProjects.length,
        totalPages: Math.ceil(allProjects.length / limit),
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

/**
 * POST /api/umkm/projects
 * Create a new business project
 */
export async function POST(request: Request) {
  try {
    await dbConnect();

    const body = await request.json();

    // Validate required fields
    const required = ["ownerId", "title", "fundingGoal", "completionDate", "trackingId"];
    for (const field of required) {
      if (!body[field]) {
        return NextResponse.json(
          { success: false, error: `Field '${field}' is required` },
          { status: 400 }
        );
      }
    }

    // Validate status enum
    const validStatuses = ["Draft", "Funding", "In_Progress", "Completed", "Cancelled"];
    if (body.status && !validStatuses.includes(body.status)) {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
        },
        { status: 400 }
      );
    }

    // Generate BIZ-XXX projectId
    const projectId = await generateProjectId();

    const newProject = new BusinessProject({
      ownerId: body.ownerId,
      projectId,
      title: body.title,
      status: body.status || "Draft",
      fundingGoal: body.fundingGoal,
      currentFunding: body.currentFunding || "0 USDT",
      progress: 0,
      completionDate: body.completionDate,
      trackingId: body.trackingId,
      description: body.description,
      businessCategory: body.businessCategory,
    });

    await newProject.save();

    return NextResponse.json(
      {
        success: true,
        data: newProject,
        message: `Business project created with ID: ${projectId}`,
      },
      { status: 201 }
    );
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
