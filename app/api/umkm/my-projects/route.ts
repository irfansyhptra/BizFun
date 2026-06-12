import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb/client";
import { Campaign } from "@/lib/models/Campaign";
import { Investment } from "@/lib/models/Investment";
import { User } from "@/lib/models/User";

export async function GET(request: NextRequest) {
  try {
    await dbConnect();

    const ownerId = request.nextUrl.searchParams.get("ownerId");
    const ownerFilter: Record<string, unknown> = {};

    if (ownerId) {
      ownerFilter.$or = [{ ownerId }, { farmerId: ownerId }];
    } else {
      // Fallback for old callers. Pages that know the logged-in user should pass ownerId.
      const pengusaha = await User.findOne({ role: { $in: ["UMKM_Owner", "Petani"] } }).sort({ createdAt: -1 });
      if (!pengusaha) {
        return NextResponse.json({
          success: true,
          summary: { totalFunded: 0, totalInvestors: 0, activeCount: 0, completedCount: 0 },
          data: [],
        });
      }
      ownerFilter.$or = [{ ownerId: pengusaha._id }, { farmerId: pengusaha._id }];
    }

    // Fetch all published campaigns belonging to this pengusaha
    const campaigns = await Campaign.find({
      ...ownerFilter,
      status: { $in: ["Funding", "In_Progress", "Completed", "Failed"] },
    }).sort({ createdAt: -1 });

    // For each campaign, fetch its investments with investor details
    const campaignsWithInvestors = await Promise.all(
      campaigns.map(async (campaign) => {
        const investments = await Investment.find({ campaignId: campaign._id, status: { $in: ["Active", "ProfitPaid"] } })
          .populate("investorId", "name email phone")
          .sort({ investedAt: -1 });

        const totalInvested = investments.reduce((sum, inv) => sum + inv.amount, 0);
        const investorCount = investments.length;

        return {
          _id: campaign._id,
          title: campaign.title,
          commodity: campaign.businessCategory || campaign.commodity || "UMKM",
          businessCategory: campaign.businessCategory || campaign.commodity || "UMKM",
          landArea: campaign.landArea || 0,
          projectScale: campaign.projectScale || `${campaign.landArea || 0}`,
          expectedOutcome: campaign.expectedOutcome || campaign.targetHarvest,
          bannerUrl: campaign.bannerUrl,
          targetAmount: campaign.targetAmount,
          currentAmount: totalInvested || campaign.currentAmount,
          status: campaign.status,
          createdAt: campaign.createdAt,
          investmentTerms: campaign.investmentTerms,
          activities: (campaign.activities || []).map((activity: any) => ({
            _id: activity._id,
            milestone: activity.milestone,
            name: activity.name,
            description: activity.description,
            startDate: activity.startDate,
            endDate: activity.endDate,
            proofRequirement: activity.proofRequirement,
            isCompleted: Boolean(activity.isCompleted),
            items: (activity.items || []).map((item: any) => ({
              name: item.name,
              category: item.category,
              quantity: item.quantity,
              unit: item.unit,
              unitPrice: item.unitPrice,
              total: item.total,
              costType: item.costType,
            })),
          })),
          investorCount,
          investments: investments.map((inv) => ({
            _id: inv._id,
            amount: inv.amount,
            status: inv.status,
            investedAt: inv.investedAt,
            investor: inv.investorId,
          })),
        };
      })
    );

    // Summary stats
    const totalFunded = campaignsWithInvestors.reduce((s, c) => s + (c.currentAmount || 0), 0);
    const totalInvestors = campaignsWithInvestors.reduce((s, c) => s + c.investorCount, 0);
    const activeCount = campaignsWithInvestors.filter((c) => c.status === "Funding").length;
    const completedCount = campaignsWithInvestors.filter((c) => c.status === "Completed").length;

    return NextResponse.json({
      success: true,
      summary: { totalFunded, totalInvestors, activeCount, completedCount },
      data: campaignsWithInvestors,
    });
  } catch (error: any) {
    console.error("myprojects error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
