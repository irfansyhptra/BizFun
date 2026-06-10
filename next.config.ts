import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
    ],
  },
  async redirects() {
    return [
      // ============================================================
      // Frontend route redirects: /petani/* → /umkm/*
      // ============================================================
      {
        source: "/petani",
        destination: "/umkm/dashboard",
        permanent: true, // 308
      },
      {
        source: "/petani/dashboard",
        destination: "/umkm/dashboard",
        permanent: true,
      },
      {
        source: "/petani/projects",
        destination: "/umkm/projects",
        permanent: true,
      },
      {
        source: "/petani/projects/create",
        destination: "/umkm/projects/create",
        permanent: true,
      },
      {
        source: "/petani/projects/:slug",
        destination: "/umkm/projects/:slug",
        permanent: true,
      },
      {
        source: "/petani/crowdfunding",
        destination: "/umkm/crowdfunding",
        permanent: true,
      },
      {
        source: "/petani/crowdfunding/:id",
        destination: "/umkm/crowdfunding/:id",
        permanent: true,
      },
      {
        source: "/petani/marketplace",
        destination: "/umkm/marketplace",
        permanent: true,
      },
      {
        source: "/petani/wallet",
        destination: "/umkm/wallet",
        permanent: true,
      },
      {
        source: "/petani/investments",
        destination: "/umkm/investments",
        permanent: true,
      },
      {
        source: "/petani/kyc",
        destination: "/umkm/kyc",
        permanent: true,
      },
      {
        source: "/petani/my-projects",
        destination: "/umkm/my-projects",
        permanent: true,
      },
      // Wildcard catch-all for any other /petani/* paths
      {
        source: "/petani/:path*",
        destination: "/umkm/:path*",
        permanent: true,
      },
      // ============================================================
      // Frontend: /farmers → /businesses
      // ============================================================
      {
        source: "/farmers",
        destination: "/businesses",
        permanent: true,
      },
      {
        source: "/farmers/:path*",
        destination: "/businesses/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
