import mongoose, { Schema, Document, Model } from "mongoose";

/**
 * Interface for Business Entity document
 * Represents UMKM businesses in the BizFun platform
 */
export interface IBusinessEntity extends Document {
  userId: mongoose.Types.ObjectId;
  businessName: string;
  businessAddress: string;
  industryCategory:
    | "Kuliner"
    | "Fashion"
    | "Teknologi"
    | "Jasa"
    | "Manufaktur"
    | "Retail"
    | "Pertanian"
    | "Lainnya";
  businessType: "Mikro" | "Kecil" | "Menengah";
  employeeCount: number;
  nib?: string; // Nomor Induk Berusaha - 13 digits
  npwp?: string; // Nomor Pokok Wajib Pajak - 15 digits
  siupNumber?: string;
  establishedYear?: number;
  website?: string;
  description?: string;
  kycStatus: "Unverified" | "Pending" | "Verified" | "Rejected";
  kycDocuments?: {
    nibUrl?: string;
    siupUrl?: string;
    npwpUrl?: string;
    ktpOwnerUrl?: string;
  };
  dashboardStats: {
    totalFundingReceived: number;
    fundingGrowthPercent: number;
    activeProjects: number;
    salesRevenue: number;
    salesLabel: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const BusinessEntitySchema: Schema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    businessName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    businessAddress: {
      type: String,
      required: true,
    },
    industryCategory: {
      type: String,
      required: true,
      enum: [
        "Kuliner",
        "Fashion",
        "Teknologi",
        "Jasa",
        "Manufaktur",
        "Retail",
        "Pertanian",
        "Lainnya",
      ],
    },
    businessType: {
      type: String,
      required: true,
      enum: ["Mikro", "Kecil", "Menengah"],
      default: "Mikro",
    },
    employeeCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    nib: {
      type: String,
      validate: {
        validator: (v: string) => !v || /^\d{13}$/.test(v),
        message: "NIB must be exactly 13 digits",
      },
    },
    npwp: {
      type: String,
      validate: {
        validator: (v: string) => !v || /^\d{15}$/.test(v),
        message: "NPWP must be exactly 15 digits",
      },
    },
    siupNumber: { type: String },
    establishedYear: {
      type: Number,
      min: 1900,
      max: new Date().getFullYear(),
    },
    website: { type: String },
    description: { type: String },
    kycStatus: {
      type: String,
      enum: ["Unverified", "Pending", "Verified", "Rejected"],
      default: "Unverified",
    },
    kycDocuments: {
      nibUrl: { type: String },
      siupUrl: { type: String },
      npwpUrl: { type: String },
      ktpOwnerUrl: { type: String },
    },
    dashboardStats: {
      totalFundingReceived: { type: Number, default: 0 },
      fundingGrowthPercent: { type: Number, default: 0 },
      activeProjects: { type: Number, default: 0 },
      salesRevenue: { type: Number, default: 0 },
      salesLabel: { type: String, default: "YTD" },
    },
  },
  { timestamps: true }
);

// Task 17.1: Add search indexes
BusinessEntitySchema.index({ industryCategory: 1 });
BusinessEntitySchema.index({ businessType: 1 });
// Full-text search index
BusinessEntitySchema.index(
    { businessName: "text", businessAddress: "text", industryCategory: "text", description: "text" },
    { name: "business_text_index", weights: { businessName: 10, industryCategory: 5, description: 1 } }
);

export const BusinessEntity: Model<IBusinessEntity> =
  mongoose.models.BusinessEntity ||
  mongoose.model<IBusinessEntity>("BusinessEntity", BusinessEntitySchema);
