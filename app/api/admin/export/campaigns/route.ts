import { NextRequest, NextResponse } from "next/server";
import { Campaign } from "@/lib/models/Campaign";
import dbConnect from "@/lib/mongodb/client";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    await dbConnect();
    
    const campaigns = await Campaign.find()
      .populate("ownerId", "name email")
      .lean();
      
    return new NextResponse(JSON.stringify(campaigns, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": 'attachment; filename="bizfun_campaigns.json"',
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
