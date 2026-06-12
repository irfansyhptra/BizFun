import mongoose, { Schema, Document, Model } from "mongoose";

export interface IInvestment extends Document {
  campaignId: mongoose.Types.ObjectId;
  investorId: mongoose.Types.ObjectId;
  orderId?: string;
  amount: number;
  status: "Pending" | "Active" | "Refunded" | "ProfitPaid" | "Failed";
  paymentStatus?: "pending" | "paid" | "failed" | "expired";
  paymentType?: string;
  transactionId?: string;
  paidAt?: Date;
  investedAt: Date;
  notes?: string;
}

const InvestmentSchema: Schema = new Schema({
  campaignId: { type: Schema.Types.ObjectId, ref: "Campaign", required: true },
  investorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  orderId: { type: String, index: true, unique: true, sparse: true },
  amount: { type: Number, required: true },
  status: {
    type: String,
    enum: ["Pending", "Active", "Refunded", "ProfitPaid", "Failed"],
    default: "Pending"
  },
  paymentStatus: {
    type: String,
    enum: ["pending", "paid", "failed", "expired"],
    default: "pending"
  },
  paymentType: { type: String },
  transactionId: { type: String },
  paidAt: { type: Date },
  notes: { type: String },
  investedAt: { type: Date, default: Date.now },
});

// Compound index: one investor per campaign (can invest multiple times — remove unique if needed)
InvestmentSchema.index({ campaignId: 1, investorId: 1 });

if (process.env.NODE_ENV === "development" && mongoose.models.Investment) {
  delete mongoose.models.Investment;
}

export const Investment: Model<IInvestment> =
  mongoose.model<IInvestment>("Investment", InvestmentSchema);
