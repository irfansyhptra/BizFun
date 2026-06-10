import { NextRequest, NextResponse } from "next/server";
import { BusinessEntity } from "@/lib/models/BusinessEntity";
import dbConnect from "@/lib/mongodb/client";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    await dbConnect();
    
    const businesses = await BusinessEntity.find()
      .populate("userId", "name email")
      .lean();
      
    // Create CSV content
    const headers = [
      "ID", "User_Name", "User_Email", "Business_Name", 
      "Industry_Category", "Business_Type", "KYC_Status", "Created_At"
    ];
    
    const csvRows = [headers.join(",")];
    
    for (const b of businesses) {
      const user = b.userId as any;
      const row = [
        b._id?.toString() || "",
        `"${user?.name || ""}"`,
        `"${user?.email || ""}"`,
        `"${b.businessName || ""}"`,
        `"${b.industryCategory || ""}"`,
        `"${b.businessType || ""}"`,
        `"${b.kycStatus || ""}"`,
        b.createdAt ? new Date(b.createdAt).toISOString() : ""
      ];
      csvRows.push(row.join(","));
    }
    
    const csvData = csvRows.join("\n");
    
    return new NextResponse(csvData, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": 'attachment; filename="bizfun_businesses.csv"',
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
