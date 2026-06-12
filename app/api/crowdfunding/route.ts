import { NextResponse } from 'next/server';
import { Campaign } from '@/lib/models/Campaign';
import { Investment } from '@/lib/models/Investment';
import dbConnect from '@/lib/mongodb/client';

export async function GET() {
  try {
    await dbConnect();

    const campaigns = await Campaign.find({
      status: 'Funding'
    })
      .sort({ createdAt: -1 })
      .select('title description businessCategory projectScale expectedOutcome commodity landArea targetHarvest targetAmount currentAmount status bannerUrl investmentTerms returnSimulation createdAt ownerId farmerId');

    const liveCampaigns = await Promise.all(
      campaigns.map(async (campaign) => {
        const paidInvestments = await Investment.aggregate([
          { $match: { campaignId: campaign._id, status: { $in: ['Active', 'ProfitPaid'] } } },
          { $group: { _id: '$campaignId', total: { $sum: '$amount' } } },
        ]);
        const liveAmount = paidInvestments[0]?.total ?? campaign.currentAmount ?? 0;
        return {
          ...campaign.toObject(),
          currentAmount: Math.max(liveAmount, campaign.currentAmount || 0),
        };
      })
    );

    const availableCampaigns = liveCampaigns.filter((campaign) => {
      const targetAmount = Number(campaign.targetAmount || 0);
      if (targetAmount <= 0) return true;

      const currentAmount = Number(campaign.currentAmount || 0);
      const minInvestment = Number(campaign.investmentTerms?.minInvestment || 10000);
      const remainingAmount = Math.max(0, targetAmount - currentAmount);

      return remainingAmount >= minInvestment;
    });

    return NextResponse.json({ success: true, data: availableCampaigns });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal mengambil data kampanye' },
      { status: 500 }
    );
  }
}
