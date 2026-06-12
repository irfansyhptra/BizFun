import { Campaign } from "@/lib/models/Campaign";
import { Investment } from "@/lib/models/Investment";
import dbConnect from "@/lib/mongodb/client";

type MidtransInvestmentNotification = {
  order_id?: string;
  transaction_status?: string;
  fraud_status?: string;
  payment_type?: string;
  transaction_id?: string;
  settlement_time?: string;
};

const PAID_STATUSES = new Set(["settlement"]);
const FAILED_STATUSES = new Set(["cancel", "deny", "expire"]);

export async function activateInvestmentPayment(orderId: string, meta: {
  paymentType?: string;
  transactionId?: string;
  paidAt?: Date;
} = {}) {
  await dbConnect();

  const investment = await Investment.findOneAndUpdate(
    { orderId, paymentStatus: "pending", status: "Pending" },
    {
      $set: {
        status: "Active",
        paymentStatus: "paid",
        paymentType: meta.paymentType,
        transactionId: meta.transactionId,
        paidAt: meta.paidAt || new Date(),
      },
    },
    { new: true }
  );

  if (!investment) {
    const existing = await Investment.findOne({ orderId });
    if (!existing) return { handled: false, alreadyPaid: false };

    const campaign = await Campaign.findById(existing.campaignId).select("currentAmount targetAmount");
    return { handled: true, alreadyPaid: existing.paymentStatus === "paid", investment: existing, campaign };
  }

  const campaign = await Campaign.findByIdAndUpdate(
    investment.campaignId,
    { $inc: { currentAmount: investment.amount } },
    { new: true }
  ).select("currentAmount targetAmount investmentTerms");

  if (campaign && campaign.targetAmount > 0) {
    const remainingAmount = Math.max(0, campaign.targetAmount - campaign.currentAmount);
    const minInvestment = Number(campaign.investmentTerms?.minInvestment || 10000);
    const shouldStartManagement = remainingAmount <= 0 || remainingAmount < minInvestment;

    if (!shouldStartManagement) {
      return { handled: true, alreadyPaid: false, investment, campaign };
    }

    await Campaign.updateOne(
      { _id: campaign._id, status: "Funding" },
      { $set: { status: "In_Progress" } }
    );
  }

  return { handled: true, alreadyPaid: false, investment, campaign };
}

export async function failInvestmentPayment(orderId: string, paymentStatus: "failed" | "expired" = "failed") {
  await dbConnect();

  const investment = await Investment.findOneAndUpdate(
    { orderId, paymentStatus: { $ne: "paid" } },
    {
      $set: {
        status: "Failed",
        paymentStatus,
      },
    },
    { new: true }
  );

  return { handled: Boolean(investment), investment };
}

export async function applyInvestmentPaymentNotification(notification: MidtransInvestmentNotification) {
  const orderId = String(notification.order_id || "");
  if (!orderId.startsWith("INV-")) return { handled: false };

  const transactionStatus = String(notification.transaction_status || "");
  const fraudStatus = String(notification.fraud_status || "");

  if (transactionStatus === "capture" && fraudStatus !== "challenge") {
    return activateInvestmentPayment(orderId, {
      paymentType: notification.payment_type,
      transactionId: notification.transaction_id,
      paidAt: notification.settlement_time ? new Date(notification.settlement_time) : new Date(),
    });
  }

  if (PAID_STATUSES.has(transactionStatus)) {
    return activateInvestmentPayment(orderId, {
      paymentType: notification.payment_type,
      transactionId: notification.transaction_id,
      paidAt: notification.settlement_time ? new Date(notification.settlement_time) : new Date(),
    });
  }

  if (FAILED_STATUSES.has(transactionStatus)) {
    return failInvestmentPayment(orderId, transactionStatus === "expire" ? "expired" : "failed");
  }

  return { handled: true };
}
