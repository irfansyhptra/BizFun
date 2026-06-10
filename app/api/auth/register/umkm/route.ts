import { NextResponse } from "next/server";
import { UmkmAuthService } from "@/lib/services/umkm-auth.service";
import { v2 as cloudinary } from "cloudinary";

export const runtime = "nodejs";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

async function saveFileCloudinary(
  file: File | null,
  prefix: string
): Promise<string | undefined> {
  if (!file || typeof file === "string") return undefined;
  if (!process.env.CLOUDINARY_API_KEY) {
    console.warn("Cloudinary API Key is missing. Returning a mock image URL.");
    return `https://res.cloudinary.com/demo/image/upload/v1312461204/sample.jpg`;
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder: `bizfun/${prefix}`, resource_type: "auto" },
      (error, result) => {
        if (error) reject(error);
        else resolve(result?.secure_url);
      }
    );
    uploadStream.end(buffer);
  });
}

/**
 * POST /api/auth/register/umkm
 * Register a new UMKM_Owner user
 */
export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    // Validate required fields
    const requiredFields = ["name", "email", "password", "businessName", "industryCategory", "businessAddress"];
    for (const field of requiredFields) {
      if (!formData.get(field)) {
        return NextResponse.json(
          { success: false, error: `Field '${field}' is required` },
          { status: 400 }
        );
      }
    }

    // Upload KYC documents
    const kycKTPUrl = await saveFileCloudinary(formData.get("kycKTP") as File, "ktp");
    const kycBusinessLicenseUrl = await saveFileCloudinary(
      formData.get("kycBusinessLicense") as File,
      "business-license"
    );

    const result = await UmkmAuthService.registerUmkm({
      name: formData.get("name") as string,
      email: formData.get("email") as string,
      password: formData.get("password") as string,
      phone: formData.get("phone") as string | undefined,
      dob: formData.get("dob") as string | undefined,
      address: formData.get("address") as string | undefined,
      nik: formData.get("nik") as string || "",
      businessName: formData.get("businessName") as string,
      businessAddress: formData.get("businessAddress") as string,
      businessCategory: formData.get("businessCategory") as string || formData.get("industryCategory") as string,
      industryCategory: formData.get("industryCategory") as string,
      employeeCount: Number(formData.get("employeeCount") || 0),
      kycKTPUrl,
      kycBusinessLicenseUrl,
    });

    return NextResponse.json({
      success: true,
      userId: result.userId,
      businessEntityId: result.businessEntityId,
      message: "UMKM registration successful",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("already registered") ? 409 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
