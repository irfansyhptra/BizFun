import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICampaign extends Document {
    title: string;
    description: string;
    // New business fields (BizFun)
    businessCategory?: string; // replaces commodity
    projectScale?: string; // replaces landArea (descriptive string)
    expectedOutcome?: string; // replaces targetHarvest
    /** New owner reference for BizFun UMKM owners */
    ownerId?: mongoose.Types.ObjectId; // replaces farmerId
    // @deprecated: kept for migration transition
    commodity?: string;
    landArea?: number;
    locationGPS?: string;
    targetHarvest?: string;
    /** @deprecated Use ownerId instead */
    farmerId?: mongoose.Types.ObjectId;
    bannerUrl?: string;
    targetAmount: number;     // in IDR or Crypto equivalent
    currentAmount: number;
    status: "Draft" | "Funding" | "In_Progress" | "Completed" | "Failed";
    smartContractAddress?: string; // the Escrow contract
    investmentTerms?: {
        minInvestment: number;
        profitSharing: number;
        fundingDeadline: Date;
        returnIfFailed: boolean;
    };
    returnSimulation?: {
        productivity: number;
        prices: { min: number; normal: number; max: number };
        salesPercentages: { min: number; normal: number; max: number };
        /** New BizFun fields */
        profitMargin?: number;
        riskFactors?: string[];
    };
    activities: Array<{
        /** New BizFun milestone values */
        milestone: "Planning" | "Launch" | "Operation" | "Completion" | "Persiapan" | "Penanaman" | "Pemeliharaan" | "Panen" | "Persiapan Usaha" | "Pengadaan Bahan" | "Produksi" | "Branding dan Kemasan" | "Pemasaran" | "Distribusi" | "Penjualan" | "Evaluasi Usaha";
        name: string;
        description: string;
        startDate: Date;
        endDate: Date;
        items: Array<{
            name: string;
            category: string;
            quantity: number;
            unit: string;
            unitPrice: number;
            total: number;
            /** Expanded cost types for BizFun */
            costType: "Material" | "Service" | "Operational" | "Logistics" | "Marketing" | "Technology" | "Jasa" | "Operasional" | "Logistik" | "Bahan baku" | "Produksi" | "Tenaga kerja" | "Branding" | "Pemasaran" | "Peralatan" | "Lainnya";
        }>;
        proofRequirement?: string;
        isCompleted: boolean;
    }>;
    createdAt: Date;
}

const ItemSchema: Schema = new Schema({
    name: { type: String, required: true },
    category: { type: String },
    quantity: { type: Number, required: true },
    unit: { type: String },
    unitPrice: { type: Number, required: true },
    total: { type: Number, required: true },
    // New BizFun cost types + legacy values for backward compatibility
    costType: {
        type: String,
        enum: ["Material", "Service", "Operational", "Logistics", "Marketing", "Technology", "Jasa", "Operasional", "Logistik", "Bahan baku", "Produksi", "Tenaga kerja", "Branding", "Pemasaran", "Peralatan", "Lainnya"],
        required: true
    },
});

const CampaignSchema: Schema = new Schema({
    title: { type: String, required: true },
    description: { type: String, required: true },
    // New BizFun fields
    businessCategory: { type: String },
    projectScale: { type: String },
    expectedOutcome: { type: String },
    ownerId: { type: Schema.Types.ObjectId, ref: "User" }, // new field
    // Legacy fields (kept during migration)
    commodity: { type: String },
    landArea: { type: Number },
    locationGPS: { type: String },
    targetHarvest: { type: String },
    farmerId: { type: Schema.Types.ObjectId, ref: "User" }, // deprecated, use ownerId
    bannerUrl: { type: String },
    targetAmount: { type: Number, required: true },
    currentAmount: { type: Number, default: 0 },
    status: {
        type: String,
        enum: ["Draft", "Funding", "In_Progress", "Completed", "Failed"],
        default: "Draft"
    },
    smartContractAddress: { type: String },
    investmentTerms: {
        minInvestment: { type: Number, default: 100000 },
        profitSharing: { type: Number, default: 0 },
        fundingDeadline: { type: Date },
        returnIfFailed: { type: Boolean, default: true }
    },
    returnSimulation: {
        productivity: { type: Number, default: 0 },
        prices: {
            min: { type: Number, default: 0 },
            normal: { type: Number, default: 0 },
            max: { type: Number, default: 0 }
        },
        salesPercentages: {
            min: { type: Number, default: 60 },
            normal: { type: Number, default: 80 },
            max: { type: Number, default: 100 }
        },
        // New BizFun fields
        profitMargin: { type: Number, default: 0 },
        riskFactors: [{ type: String }]
    },
    activities: [{
        // New BizFun milestones + legacy values for backward compatibility
        milestone: {
            type: String,
            enum: ["Planning", "Launch", "Operation", "Completion", "Persiapan", "Penanaman", "Pemeliharaan", "Panen", "Persiapan Usaha", "Pengadaan Bahan", "Produksi", "Branding dan Kemasan", "Pemasaran", "Distribusi", "Penjualan", "Evaluasi Usaha"],
            required: true
        },
        name: { type: String, required: true },
        description: { type: String },
        startDate: { type: Date },
        endDate: { type: Date },
        items: [ItemSchema],
        proofRequirement: { type: String },
        isCompleted: { type: Boolean, default: false }
    }],
    createdAt: { type: Date, default: Date.now },
});

// Task 17.1: Add search indexes
CampaignSchema.index({ businessCategory: 1 });
CampaignSchema.index({ ownerId: 1 });
CampaignSchema.index({ status: 1 });
// Full-text search index
CampaignSchema.index(
    { title: "text", description: "text", businessCategory: "text", expectedOutcome: "text" },
    { name: "campaign_text_index", weights: { title: 10, businessCategory: 5, description: 1 } }
);

if (process.env.NODE_ENV === "development" && mongoose.models.Campaign) {
    delete mongoose.models.Campaign;
}

export const Campaign: Model<ICampaign> = mongoose.model<ICampaign>("Campaign", CampaignSchema);
