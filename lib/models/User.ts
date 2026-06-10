import mongoose, { Schema, Document, Model } from "mongoose";

/**
 * @deprecated Use IUmkmProfile instead. Kept for migration period backward compatibility.
 */
export interface IPetaniProfile {
    nik: string;
    groupName?: string;
    location: string;
    commodity: string;
    area: number;
    kycKTPUrl?: string;
    kycLandUrl?: string;
}

/**
 * UMKM Owner profile for BizFun platform (replaces IPetaniProfile)
 */
export interface IUmkmProfile {
    nik: string;
    businessName: string;
    businessAddress: string;
    businessCategory: string;
    employeeCount: number;
    kycKTPUrl?: string;
    kycBusinessLicenseUrl?: string;
}

export interface IKonsumenProfile {
    phone: string;
    address: string;
    provinsi: string;
    kota: string;
    kodepos: string;
    kycUrl?: string;
    
    // Investasi fields
    nikPaspor?: string;
    npwp?: string;
    incomeSource?: string;
    riskProfile?: string;
    kycDocUrl?: string;
    kycSelfieUrl?: string;
}

export interface IInvestorProfile {
    nik?: string;
    companyName?: string;
    investmentExperience?: string;
    kycIdUrl?: string;
}

export interface IUser extends Document {
    name: string;
    email: string;
    password?: string;
    /** New BizFun roles. UMKM_Owner replaces Petani. Consumer replaces Konsumen. */
    role: "UMKM_Owner" | "Consumer" | "Investor" | "Admin" | "Petani" | "Konsumen";
    dob?: Date;
    phone?: string;
    address?: string;
    kycStatus: "Pending" | "Verified" | "Rejected" | "Unverified";
    
    /** New UMKM profile for BizFun UMKM_Owner users */
    umkmProfile?: IUmkmProfile;
    /** @deprecated Kept for migration period only. Use umkmProfile instead. */
    petaniProfile?: IPetaniProfile;
    /** @deprecated Kept for backward compatibility. Consumer profile. */
    konsumenProfile?: IKonsumenProfile;
    investorProfile?: IInvestorProfile;
    
    transactions?: mongoose.Types.ObjectId[]; // References to Transaction documents
    
    createdAt: Date;
    updatedAt: Date;
}

const UserSchema: Schema = new Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String }, // Tambahan field password (optional untuk provider auth lain)
    role: {
        type: String,
        required: true,
        // New BizFun roles: UMKM_Owner (was Petani), Consumer (was Konsumen)
        // Old roles kept during migration transition period
        enum: ["UMKM_Owner", "Consumer", "Investor", "Admin", "Petani", "Konsumen"]
    },
    dob: { type: Date },
    phone: { type: String },
    address: { type: String },
    kycStatus: {
        type: String,
        default: "Unverified",
        enum: ["Unverified", "Pending", "Verified", "Rejected"]
    },
    
    // New UMKM profile (BizFun)
    umkmProfile: {
        nik: String,
        businessName: String,
        businessAddress: String,
        businessCategory: String,
        employeeCount: { type: Number, default: 0 },
        kycKTPUrl: String,
        kycBusinessLicenseUrl: String,
    },

    // @deprecated: petaniProfile - kept for migration transition period
    petaniProfile: {
        nik: String,
        groupName: String,
        location: String,
        commodity: String,
        area: Number,
        kycKTPUrl: String,
        kycLandUrl: String,
    },
    
    konsumenProfile: {
        phone: String,
        address: String,
        provinsi: String,
        kota: String,
        kodepos: String,
        kycUrl: String,
        
        nikPaspor: String,
        npwp: String,
        incomeSource: String,
        riskProfile: String,
        kycDocUrl: String,
        kycSelfieUrl: String,
    },
    
    investorProfile: {
        nik: String,
        companyName: String,
        investmentExperience: String,
        kycIdUrl: String,
    },
    
    transactions: [{ type: Schema.Types.ObjectId, ref: "Transaction" }],
    
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
});

// Update the updatedAt field on save
UserSchema.pre('save', function () {
    this.updatedAt = new Date();
});

// Prevent model overwrite in hot-reload
export const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
