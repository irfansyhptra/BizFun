"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

import LiveUpdates from "@/components/dashboard/LiveUpdates";
import DraftProjects from "@/components/dashboard/DraftProjects";
import { getStoredProfile } from "@/lib/auth/client";

type UmkmDashboardResponse = {
  success: boolean;
  data?: {
    businessName: string;
    stats: {
      totalFundingReceivedLabel: string;
      fundingGrowthPercent: number;
      activeProjects: number;
      salesRevenueLabel: string;
      salesLabel: string;
    };
  };
};

export default function BizFunUmkmDashboard() {
  const [dashboardData, setDashboardData] = useState<UmkmDashboardResponse["data"]>();
  const [profileName, setProfileName] = useState("UMKM Owner");

  useEffect(() => {
    const fetchDashboardData = async () => {
      const profile = getStoredProfile();
      const userId = profile?.id;
      setProfileName(profile?.name || "UMKM Owner");

      const query = userId ? `?userId=${encodeURIComponent(userId)}` : "";
      const res = await fetch(`/api/umkm/dashboard${query}`);
      const json: UmkmDashboardResponse = await res.json();
      if (json.success && json.data) {
        setDashboardData(json.data);
      }
    };
    fetchDashboardData();
  }, []);

  return (
    <>
      {/* Header Section */}
      <header className="flex justify-between items-end mb-10">
        <div>
          <h2 className="text-2xl md:text-3xl font-plus font-extrabold tracking-tight text-blue-dark">UMKM Dashboard</h2>
          <p className="text-slate-gray mt-1">Selamat datang, {dashboardData?.businessName ?? profileName}. Berikut performa bisnis Anda.</p>
        </div>
        <Link
          href="/umkm/crowdfunding"
          className="flex items-center gap-2 bg-gradient-to-r from-blue-main to-[#10B981] text-white px-6 py-3 rounded-xl font-semibold shadow-md hover:shadow-lg active:scale-95 transition-all"
        >
          <span className="material-symbols-outlined">add_circle</span>
          Buat Proyek Pendanaan
        </Link>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-12">
        {/* Total Funding */}
        <div className="bg-white/70 backdrop-blur-md border border-white/50 p-6 rounded-2xl relative overflow-hidden group shadow-sm hover:shadow-md transition-all">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-blue-main/5 rounded-full blur-2xl group-hover:bg-blue-main/10 transition-colors" />
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-blue-main/10 flex items-center justify-center rounded-xl text-blue-main">
              <span className="material-symbols-outlined">payments</span>
            </div>
            <span className="text-sm font-semibold text-slate-gray">Total Funding Received</span>
          </div>
          <div className="flex items-end gap-2">
            <span className="text-2xl font-bold text-blue-dark">{dashboardData?.stats.totalFundingReceivedLabel ?? "Rp 0"}</span>
            <span className="text-xs text-blue-main font-bold mb-1 flex items-center">
              <span className="material-symbols-outlined text-xs">trending_up</span>
              +{dashboardData?.stats.fundingGrowthPercent ?? 0}%
            </span>
          </div>
        </div>

        {/* Active Projects */}
        <div className="bg-white/70 backdrop-blur-md border border-white/50 p-6 rounded-2xl relative overflow-hidden group shadow-sm hover:shadow-md transition-all">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-golden-harvest/5 rounded-full blur-2xl group-hover:bg-golden-harvest/10 transition-colors" />
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-golden-harvest/10 flex items-center justify-center rounded-xl text-golden-harvest">
              <span className="material-symbols-outlined">assignment</span>
            </div>
            <span className="text-sm font-semibold text-slate-gray">Active Projects</span>
          </div>
          <div className="flex items-end gap-2">
            <span className="text-2xl font-bold text-blue-dark">{dashboardData?.stats.activeProjects ?? 0} Proyek Aktif</span>
            <span className="text-xs text-slate-gray font-semibold mb-1">In progress</span>
          </div>
        </div>

        {/* Sales Revenue */}
        <div className="bg-white/70 backdrop-blur-md border border-white/50 p-6 rounded-2xl relative overflow-hidden group shadow-sm hover:shadow-md transition-all">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-blockchain-accent/5 rounded-full blur-2xl group-hover:bg-blockchain-accent/10 transition-colors" />
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-blockchain-accent/10 flex items-center justify-center rounded-xl text-blockchain-accent">
              <span className="material-symbols-outlined">shopping_cart</span>
            </div>
            <span className="text-sm font-semibold text-slate-gray">Sales Revenue</span>
          </div>
          <div className="flex items-end gap-2">
            <span className="text-2xl font-bold text-blue-dark">{dashboardData?.stats.salesRevenueLabel ?? "Rp 0"}</span>
            <span className="text-xs text-blockchain-accent font-bold mb-1 flex items-center">
              <span className="material-symbols-outlined text-xs">arrow_upward</span>
              {dashboardData?.stats.salesLabel ?? "-"}
            </span>
          </div>
        </div>
      </div>

      <DraftProjects />

      <LiveUpdates />
    </>
  );
}
