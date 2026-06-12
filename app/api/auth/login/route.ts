import { NextResponse } from "next/server";
import { User } from "@/lib/models/User";
import mongoose from "mongoose";
import bcrypt from "bcrypt";

export async function POST(request: Request) {
    try {
        const { email, password } = await request.json();

        if (!email || !password) {
            return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
        }

        // Connect to MongoDB
        if (mongoose.connection.readyState !== 1) {
             const MONGODB_URI = process.env.MONGODB_URI;
             if (!MONGODB_URI) throw new Error("MONGODB_URI is required");
             await mongoose.connect(MONGODB_URI);
        }

        const user = await User.findOne({ email });

        if (!user || !user.password) {
            return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
        }

        // Return error if user is rejected
        if (user.kycStatus === "Rejected") {
            return NextResponse.json({ error: "Akun Anda ditolak. Silahkan hubungi admin." }, { status: 403 });
        }

        const response = NextResponse.json({ 
            success: true, 
            user: {
                id: String(user._id),
                email: user.email,
                name: user.name,
                phone: user.phone || user.konsumenProfile?.phone || "",
                address: user.address || user.umkmProfile?.businessAddress || user.konsumenProfile?.address || "",
                role: user.role,
                kycStatus: user.kycStatus
            }
        });

        response.cookies.set("next-auth.session-token", "dummy-session-token-for-dev", {
            path: "/",
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            maxAge: 60 * 60 * 24 * 7
        });

        return response;

    } catch (error: unknown) {
        console.error("Login API Error:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
