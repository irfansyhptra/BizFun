import { NextRequest, NextResponse } from "next/server";
import { BusinessProject } from "@/lib/models/BusinessProject";
import dbConnect from "@/lib/mongodb/client";

export const runtime = "nodejs";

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
    const status = searchParams.get("status");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);
    const skip = (page - 1) * limit;

    const filter: Record<string, any> = {};
    if (ownerId) filter.ownerId = ownerId;
    if (status) filter.status = status;

    const [projects, total] = await Promise.all([
      BusinessProject.find(filter)
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .lean(),
      BusinessProject.countDocuments(filter),
    ]);

    // Calculate progress for each project
    const projectsWithProgress = projects.map((project) => ({
      ...project,
      progressPercentage: Math.min(100, Math.max(0, project.progress || 0)),
    }));

    return NextResponse.json({
      success: true,
      data: projectsWithProgress,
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
