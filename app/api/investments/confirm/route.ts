import { NextResponse } from "next/server";
import { activateInvestmentPayment } from "@/lib/services/investment-payment.service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const orderId = String(body.orderId || "");

    if (!orderId.startsWith("INV-")) {
      return NextResponse.json({ success: false, message: "Order pendanaan tidak valid" }, { status: 400 });
    }

    const result = await activateInvestmentPayment(orderId, {
      paymentType: body.paymentType,
      transactionId: body.transactionId,
      paidAt: body.paidAt ? new Date(body.paidAt) : new Date(),
    });

    if (!result.handled) {
      return NextResponse.json({ success: false, message: "Transaksi pendanaan tidak ditemukan" }, { status: 404 });
    }

    const currentAmount = Number(result.campaign?.currentAmount || 0);
    const targetAmount = Number(result.campaign?.targetAmount || 0);

    return NextResponse.json({
      success: true,
      data: {
        alreadyPaid: result.alreadyPaid,
        investmentId: result.investment?._id,
        currentAmount,
        targetAmount,
        progressPercentage: targetAmount > 0 ? Math.min(100, (currentAmount / targetAmount) * 100) : 0,
      },
    });
  } catch (error: unknown) {
    console.error("POST /api/investments/confirm error:", error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Gagal mengonfirmasi pendanaan" },
      { status: 500 }
    );
  }
}
