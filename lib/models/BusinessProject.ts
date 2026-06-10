import mongoose, { Schema, Document, Model } from "mongoose";

/**
 * Interface for BusinessProject document (replaces FarmProject)
 * Tracks UMKM business projects funded through the BizFun platform
 */
export interface IBusinessProject extends Document {
  ownerId: mongoose.Types.ObjectId; // replaces farmerId
  projectId: string; // BIZ-XXX format (was PRJ-XXX)
  title: string;
  status: "Draft" | "Funding" | "In_Progress" | "Completed" | "Cancelled";
  fundingGoal: string; // e.g., "5.000 USDT"
  currentFunding: string; // e.g., "5.000 USDT"
  progress: number; // 0-100
  completionDate: string; // replaces harvestDate
  trackingId: string; // replaces traceabilityId
  description?: string;
  businessCategory?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BusinessProjectSchema: Schema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    projectId: {
      type: String,
      required: true,
      unique: true,
      validate: {
        validator: (v: string) => /^BIZ-\d+$/.test(v),
        message: "projectId must match BIZ-XXX format",
      },
      index: true,
    },
    title: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ["Draft", "Funding", "In_Progress", "Completed", "Cancelled"],
      default: "Draft",
    },
    fundingGoal: {
      type: String,
      required: true,
    },
    currentFunding: {
      type: String,
      required: true,
    },
    progress: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      default: 0,
    },
    completionDate: {
      type: String,
      required: true,
    },
    trackingId: {
      type: String,
      required: true,
    },
    description: {
      type: String,
    },
    businessCategory: {
      type: String,
    },
  },
  { timestamps: true }
);

export const BusinessProject: Model<IBusinessProject> =
  mongoose.models.BusinessProject ||
  mongoose.model<IBusinessProject>("BusinessProject", BusinessProjectSchema);
