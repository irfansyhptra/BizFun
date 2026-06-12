import { User } from '@/lib/models/User';
import { Investment } from '@/lib/models/Investment';
import { Campaign } from '@/lib/models/Campaign';
import dbConnect from '@/lib/mongodb/client';
import mongoose from 'mongoose';

const currencyFormatter = new Intl.NumberFormat('id-ID');

export async function getInvestorDashboardData(userId?: string | null) {
  await dbConnect();

  const investor = userId && mongoose.Types.ObjectId.isValid(userId)
    ? await User.findById(userId).lean()
    : await User.findOne({ role: { $in: ["Investor", "Konsumen", "Consumer"] } }).sort({ createdAt: -1 }).lean();
  
  let investments: any[] = [];
  if (investor) {
      investments = await Investment.find({ investorId: investor._id, status: { $in: ["Active", "ProfitPaid"] } })
        .populate('campaignId', 'title targetAmount currentAmount bannerUrl investmentTerms status')
        .sort({ investedAt: -1 })
        .lean();
  }

  // Calculate stats
  let totalPortfolioValue = 0;
  let totalROI = 0;
  let activeAssetsCount = 0;

  investments.forEach((inv: any) => {
      totalPortfolioValue += inv.amount;
      if (inv.status === 'Active') activeAssetsCount += 1;
      if (inv.status === 'ProfitPaid') {
          // just simulating ROI payment
          totalROI += (inv.amount * 0.12);
      }
  });

  return {
    id: investor ? String(investor._id) : "new",
    name: investor ? investor.name : "Investor",
    walletBalance: 42500000, // mock wallet balance
    stats: {
        portfolioValue: totalPortfolioValue,
        portfolioValueLabel: `Rp ${totalPortfolioValue ? currencyFormatter.format(totalPortfolioValue) : '0'}`,
        roiReceived: totalROI,
        roiReceivedLabel: `Rp ${totalROI ? currencyFormatter.format(totalROI) : '0'}`,
        activeAssets: activeAssetsCount,
        averageAnnualYield: 12.8, // this could be calculated based on terms
        estimatedRunningROI: Math.round(totalPortfolioValue * 0.12),
        estimatedRunningROILabel: `Rp ${totalPortfolioValue ? currencyFormatter.format(Math.round(totalPortfolioValue * 0.12)) : '0'}`,
    },
    investments: investments.map((inv: any) => ({
        id: String(inv._id),
        amount: inv.amount,
        amountLabel: `Rp ${currencyFormatter.format(inv.amount)}`,
        status: inv.status,
        investedAt: inv.investedAt.toISOString(),
        campaign: inv.campaignId ? {
            id: String(inv.campaignId._id),
            title: inv.campaignId.title,
            imageUrl: inv.campaignId.bannerUrl || "https://images.unsplash.com/photo-1592650073507-6c2e3ca914a8?auto=format&fit=crop&q=80&w=200&h=200",
            targetAmount: inv.campaignId.targetAmount,
            currentAmount: inv.campaignId.currentAmount,
            campaignStatus: inv.campaignId.status,
            roi: inv.campaignId.investmentTerms?.profitSharing || 12,
            deadline: inv.campaignId.investmentTerms?.fundingDeadline?.toISOString() || null
        } : null
    }))
  };
}
