import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import mongoose from "mongoose";
import { Campaign } from "@/lib/models/Campaign";
import { Investment } from "@/lib/models/Investment";
import { User } from "@/lib/models/User";
import dbConnect from "@/lib/mongodb/client";
import { createTransaction } from "@/lib/services/midtrans.service";

export async function POST(request: Request) {
  try {
    await dbConnect();

    const body = await request.json();
    const campaignId = String(body.campaignId || "");
    const investorId = String(body.investorId || "");
    const amount = Number(body.amount || 0);

    if (!mongoose.Types.ObjectId.isValid(campaignId)) {
      return NextResponse.json({ success: false, message: "ID proyek tidak valid" }, { status: 400 });
    }

    if (!mongoose.Types.ObjectId.isValid(investorId)) {
      return NextResponse.json({ success: false, message: "Investor tidak valid. Silakan login ulang." }, { status: 400 });
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ success: false, message: "Nominal investasi tidak valid" }, { status: 400 });
    }

    const [campaign, investor] = await Promise.all([
      Campaign.findById(campaignId),
      User.findById(investorId).lean(),
    ]);

    if (!campaign) {
      return NextResponse.json({ success: false, message: "Proyek tidak ditemukan" }, { status: 404 });
    }

    if (campaign.status !== "Funding") {
      return NextResponse.json({ success: false, message: "Proyek ini tidak sedang membuka pendanaan" }, { status: 400 });
    }

    if (!investor) {
      return NextResponse.json({ success: false, message: "Data investor tidak ditemukan" }, { status: 404 });
    }

    const minInvestment = Number(campaign.investmentTerms?.minInvestment || 10000);
    if (amount < minInvestment) {
      return NextResponse.json(
        { success: false, message: `Minimal investasi Rp ${new Intl.NumberFormat("id-ID").format(minInvestment)}` },
        { status: 400 }
      );
    }

    const remainingAmount = Math.max(0, Number(campaign.targetAmount || 0) - Number(campaign.currentAmount || 0));
    if (remainingAmount <= 0) {
      return NextResponse.json(
        { success: false, message: "Target pendanaan proyek ini sudah tercapai. Pengelolaan dana dilanjutkan melalui milestone." },
        { status: 400 }
      );
    }

    if (remainingAmount < minInvestment) {
      return NextResponse.json(
        { success: false, message: "Sisa target pendanaan sudah di bawah minimal investasi. Proyek dilanjutkan ke pengelolaan milestone." },
        { status: 400 }
      );
    }

    if (remainingAmount > 0 && amount > remainingAmount) {
      return NextResponse.json(
        { success: false, message: `Nominal melebihi sisa target pendanaan Rp ${new Intl.NumberFormat("id-ID").format(remainingAmount)}` },
        { status: 400 }
      );
    }

    const orderId = `INV-${randomUUID()}`;
    await Investment.create({
      campaignId: campaign._id,
      investorId: investor._id,
      orderId,
      amount,
      status: "Pending",
      paymentStatus: "pending",
      notes: `Pendanaan untuk proyek ${campaign.title}`,
    });

    const transaction = await createTransaction({
      orderId,
      grossAmount: amount,
      firstName: investor.name || body.investorName || "Investor",
      email: investor.email || body.investorEmail || "investor@bizfun.local",
    });

    return NextResponse.json({
      success: true,
      data: {
        orderId,
        token: transaction.token,
        redirect_url: transaction.redirect_url,
      },
    });
  } catch (error: unknown) {
    console.error("POST /api/investments/checkout error:", error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Gagal membuat transaksi pendanaan" },
      { status: 500 }
    );
  }
}
