import { NextResponse } from 'next/server';
import { Campaign } from '@/lib/models/Campaign';
import { User } from '@/lib/models/User';
import dbConnect from '@/lib/mongodb/client';

export async function GET() {
  try {
    await dbConnect();

    // Authenticate pengusaha
    const pengusaha = await User.findOne({ role: 'Petani' });
    if (!pengusaha) {
      return NextResponse.json({ success: false, message: 'Pengusaha not found' }, { status: 404 });
    }

    // Fetch draft campaigns
    const drafts = await Campaign.find({
      farmerId: pengusaha._id,
      status: 'Draft'
    }).sort({ createdAt: -1 });

    return NextResponse.json({ success: true, data: drafts });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: 'Failed to fetch draft campaigns', error: error.message },
      { status: 500 }
    );
  }
}
