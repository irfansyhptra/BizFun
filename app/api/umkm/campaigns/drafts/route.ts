import { NextRequest, NextResponse } from "next/server";
import { Campaign } from "@/lib/models/Campaign";
import { User } from "@/lib/models/User";
import dbConnect from "@/lib/mongodb/client";

export async function GET(request: NextRequest) {
  try {
    await dbConnect();

    const ownerId = request.nextUrl.searchParams.get("ownerId");
    let resolvedOwnerId: string | undefined = ownerId || undefined;

    if (!resolvedOwnerId) {
      const owner = await User.findOne({ role: { $in: ["UMKM_Owner", "Petani"] } }).sort({ createdAt: -1 });
      resolvedOwnerId = owner?._id?.toString();
    }

    const filter: Record<string, unknown> = { status: "Draft" };
    if (resolvedOwnerId) {
      filter.$or = [{ ownerId: resolvedOwnerId }, { farmerId: resolvedOwnerId }];
    }

    const drafts = await Campaign.find(filter).sort({ createdAt: -1 });

    return NextResponse.json({ success: true, data: drafts });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil draft proyek UMKM",
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}
