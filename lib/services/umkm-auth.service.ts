/**
 * UMKM Auth Service - handles UMKM_Owner registration and profile management
 */

import { User, IUser } from "@/lib/models/User";
import { BusinessEntity } from "@/lib/models/BusinessEntity";
import bcrypt from "bcrypt";
import mongoose from "mongoose";

const connectDB = async () => {
  if (mongoose.connection.readyState !== 1) {
    const MONGODB_URI = process.env.MONGODB_URI;
    if (!MONGODB_URI) throw new Error("MONGODB_URI is required");
    await mongoose.connect(MONGODB_URI);
  }
};

export interface UmkmRegistrationData {
  name: string;
  email: string;
  password: string;
  phone?: string;
  dob?: string;
  address?: string;
  // UMKM Profile
  nik: string;
  businessName: string;
  businessAddress: string;
  businessCategory: string;
  industryCategory: string;
  employeeCount?: number;
  kycKTPUrl?: string;
  kycBusinessLicenseUrl?: string;
}

export class UmkmAuthService {
  /**
   * Register a new UMKM_Owner user with umkmProfile and BusinessEntity record
   */
  static async registerUmkm(data: UmkmRegistrationData): Promise<{
    userId: string;
    businessEntityId: string;
  }> {
    await connectDB();

    // Check email uniqueness
    const existing = await User.findOne({ email: data.email });
    if (existing) throw new Error("Email already registered");

    const hashedPassword = await bcrypt.hash(data.password, 10);

    // Create User with UMKM_Owner role
    const newUser = new User({
      name: data.name,
      email: data.email,
      phone: data.phone,
      dob: data.dob,
      address: data.address,
      password: hashedPassword,
      role: "UMKM_Owner",
      kycStatus: "Pending",
      umkmProfile: {
        nik: data.nik,
        businessName: data.businessName,
        businessAddress: data.businessAddress,
        businessCategory: data.businessCategory,
        employeeCount: data.employeeCount || 0,
        kycKTPUrl: data.kycKTPUrl,
        kycBusinessLicenseUrl: data.kycBusinessLicenseUrl,
      },
    });

    await newUser.save();

    // Create BusinessEntity record
    const businessEntity = new BusinessEntity({
      userId: newUser._id,
      businessName: data.businessName,
      businessAddress: data.businessAddress,
      industryCategory: data.industryCategory,
      businessType: "Mikro", // Default
      employeeCount: data.employeeCount || 0,
      kycStatus: "Pending",
      kycDocuments: {
        ktpOwnerUrl: data.kycKTPUrl,
        nibUrl: data.kycBusinessLicenseUrl,
      },
      dashboardStats: {
        totalFundingReceived: 0,
        fundingGrowthPercent: 0,
        activeProjects: 0,
        salesRevenue: 0,
        salesLabel: "YTD",
      },
    });

    await businessEntity.save();

    return {
      userId: String(newUser._id),
      businessEntityId: String(businessEntity._id),
    };
  }
}
