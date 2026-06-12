/**
 * UMKM Dashboard Service - fetches dashboard data for UMKM_Owner users
 */

import { BusinessEntity } from "@/lib/models/BusinessEntity";
import { BusinessProject } from "@/lib/models/BusinessProject";
import { User } from "@/lib/models/User";
import dbConnect from "@/lib/mongodb/client";

const currencyFormatter = new Intl.NumberFormat("id-ID");

export interface UmkmDashboardData {
  id: string;
  name: string;
  businessName: string;
  businessAddress: string;
  industryCategory: string;
  businessType: string;
  kycStatus: string;
  stats: {
    totalFundingReceived: number;
    totalFundingReceivedLabel: string;
    fundingGrowthPercent: number;
    activeProjects: number;
    salesRevenue: number;
    salesRevenueLabel: string;
    salesLabel: string;
  };
  recentProjects: Array<{
    id: string;
    projectId: string;
    title: string;
    status: string;
    progress: number;
    completionDate: string;
  }>;
}

/**
 * Get UMKM dashboard data for a specific user
 */
export async function getUmkmDashboardData(userId?: string): Promise<UmkmDashboardData> {
  await dbConnect();

  // Find business entity (by userId if provided, or first found)
  const query = userId ? { userId } : {};
  const businessEntity = await BusinessEntity.findOne(query)
    .populate("userId", "name email kycStatus")
    .sort({ createdAt: -1 })
    .lean();

  if (!businessEntity) {
    const user = userId ? await User.findById(userId).select("name address").lean() : null;

    // Return empty structure for new UMKM
    return {
      id: "new",
      name: user?.name || "UMKM Owner",
      businessName: user?.name || "Bisnis Saya",
      businessAddress: user?.address || "-",
      industryCategory: "Lainnya",
      businessType: "Mikro",
      kycStatus: "Unverified",
      stats: {
        totalFundingReceived: 0,
        totalFundingReceivedLabel: "Rp 0",
        fundingGrowthPercent: 0,
        activeProjects: 0,
        salesRevenue: 0,
        salesRevenueLabel: "Rp 0",
        salesLabel: "YTD",
      },
      recentProjects: [],
    };
  }

  const stats = businessEntity.dashboardStats || {};
  const user = businessEntity.userId as any;

  // Fetch recent projects
  const recentProjectDocs = await BusinessProject.find({
    ownerId: businessEntity.userId,
  })
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();

  const recentProjects = recentProjectDocs.map((project) => ({
    id: String(project._id),
    projectId: project.projectId,
    title: project.title,
    status: project.status,
    progress: project.progress || 0,
    completionDate: project.completionDate,
  }));

  // Calculate active projects count
  const activeProjectCount = await BusinessProject.countDocuments({
    ownerId: businessEntity.userId,
    status: { $in: ["Funding", "In_Progress"] },
  });

  return {
    id: String(businessEntity._id),
    name: user?.name || "UMKM Owner",
    businessName: businessEntity.businessName,
    businessAddress: businessEntity.businessAddress,
    industryCategory: businessEntity.industryCategory,
    businessType: businessEntity.businessType,
    kycStatus: businessEntity.kycStatus,
    stats: {
      totalFundingReceived: Number(stats.totalFundingReceived || 0),
      totalFundingReceivedLabel: `Rp ${currencyFormatter.format(Number(stats.totalFundingReceived || 0))}`,
      fundingGrowthPercent: Number(stats.fundingGrowthPercent || 0),
      activeProjects: activeProjectCount,
      salesRevenue: Number(stats.salesRevenue || 0),
      salesRevenueLabel: `Rp ${currencyFormatter.format(Number(stats.salesRevenue || 0))}`,
      salesLabel: stats.salesLabel || "YTD",
    },
    recentProjects,
  };
}
