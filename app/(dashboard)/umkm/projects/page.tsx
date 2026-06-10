"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";

type BusinessProject = {
  _id: string;
  projectId: string;
  title: string;
  businessCategory: string;
  status: "Draft" | "Funding" | "In_Progress" | "Completed" | "Cancelled";
  fundingGoal: number;
  currentFunding: string;
  progressPercentage: number;
  createdAt: string;
};

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; dot: string; icon: string }> = {
  Draft: { label: "Draft", bg: "bg-slate-100", text: "text-slate-600", dot: "bg-slate-400", icon: "edit_note" },
  Funding: { label: "Pendanaan", bg: "bg-blue-100", text: "text-blue-700", dot: "bg-blue-500 animate-pulse", icon: "campaign" },
  In_Progress: { label: "Berjalan", bg: "bg-amber-100", text: "text-amber-700", dot: "bg-amber-500", icon: "engineering" },
  Completed: { label: "Selesai", bg: "bg-emerald-100", text: "text-emerald-700", dot: "bg-emerald-500", icon: "check_circle" },
  Cancelled: { label: "Dibatalkan", bg: "bg-red-100", text: "text-red-700", dot: "bg-red-500", icon: "cancel" },
};

export default function BusinessProjectsPage() {
  const [projects, setProjects] = useState<BusinessProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const fetchProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/umkm/projects");
      const json = await res.json();
      if (json.success) {
        setProjects(json.data);
      }
    } catch (error) {
      console.error("Error fetching projects:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const filteredProjects = projects.filter((p) => {
    const matchesStatus = filterStatus === "all" || p.status === filterStatus;
    const matchesSearch = p.title.toLowerCase().includes(searchQuery.toLowerCase()) || p.projectId.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 relative z-10">
        <div>
          <h1 className="text-3xl font-extrabold text-blue-dark font-plus tracking-tight flex items-center gap-2">
            <span className="material-symbols-outlined text-blue-main text-4xl">work</span>
            Direktori Proyek Bisnis
          </h1>
          <p className="text-slate-500 mt-1 max-w-lg">
            Jelajahi seluruh proyek bisnis UMKM yang terdaftar di platform BizFun.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/umkm/projects/create"
            className="flex items-center gap-2 bg-gradient-to-r from-blue-main to-[#10B981] text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-md hover:shadow-lg active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            Buat Proyek
          </Link>
        </div>
      </div>

      {/* ── Filters & Search ── */}
      <div className="bg-white/60 backdrop-blur-xl border border-white/50 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row gap-4 relative z-10">
        <div className="relative flex-1">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">search</span>
          <input
            type="text"
            placeholder="Cari nama proyek atau ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-white/80 border border-slate-200 focus:border-blue-main focus:ring-4 focus:ring-blue-main/10 rounded-xl outline-none transition-all font-medium text-slate-700 placeholder:text-slate-400"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide shrink-0 items-center">
          {[
            { k: "all", l: "Semua" },
            { k: "Funding", l: "Pendanaan" },
            { k: "In_Progress", l: "Berjalan" },
            { k: "Completed", l: "Selesai" },
          ].map((f) => (
            <button
              key={f.k}
              onClick={() => setFilterStatus(f.k)}
              className={`whitespace-nowrap px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                filterStatus === f.k
                  ? "bg-blue-main text-white shadow-md shadow-blue-main/20"
                  : "bg-white text-slate-500 border border-slate-200 hover:border-blue-300 hover:text-blue-main"
              }`}
            >
              {f.l}
            </button>
          ))}
        </div>
      </div>

      {/* ── Projects Grid ── */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 relative z-10">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 bg-white/60 rounded-3xl border border-white/50 animate-pulse" />
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="text-center py-20 bg-white/60 backdrop-blur-xl border border-white/50 rounded-3xl shadow-sm relative z-10">
          <div className="w-24 h-24 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-5xl text-blue-300">search_off</span>
          </div>
          <h3 className="font-extrabold text-blue-dark text-xl mb-2">Proyek Tidak Ditemukan</h3>
          <p className="text-slate-500 max-w-md mx-auto">
            Tidak ada proyek bisnis yang sesuai dengan kriteria pencarian atau filter Anda saat ini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 relative z-10">
          {filteredProjects.map((p) => {
            const st = STATUS_CONFIG[p.status] || STATUS_CONFIG.Draft;
            return (
              <Link
                href={`/umkm/projects/${p.projectId}`}
                key={p._id}
                className="group bg-white/80 backdrop-blur-xl border border-white/80 rounded-3xl p-5 shadow-sm hover:shadow-xl hover:shadow-blue-main/10 hover:-translate-y-1 transition-all duration-300 flex flex-col"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-50 to-emerald-50 border border-blue-100 flex items-center justify-center text-blue-main group-hover:scale-110 transition-transform duration-300">
                      <span className="material-symbols-outlined text-2xl">business</span>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-400 mb-0.5">{p.projectId}</p>
                      <p className="text-[11px] font-extrabold text-blue-main bg-blue-50 px-2 py-0.5 rounded-full inline-block">
                        {p.businessCategory || "Retail"}
                      </p>
                    </div>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full ${st.bg} ${st.text}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                    {st.label}
                  </span>
                </div>

                <h3 className="text-lg font-extrabold text-blue-dark leading-tight mb-4 group-hover:text-blue-main transition-colors">
                  {p.title}
                </h3>

                <div className="mt-auto pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex justify-between items-end">
                    <div>
                      <p className="text-xs font-semibold text-slate-400 mb-0.5">Terkumpul</p>
                      <p className="text-sm font-extrabold text-slate-700">Rp {p.currentFunding}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-slate-400 mb-0.5">Target</p>
                      <p className="text-sm font-extrabold text-blue-main">Rp {new Intl.NumberFormat("id-ID").format(p.fundingGoal)}</p>
                    </div>
                  </div>
                  
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-main to-[#10B981] rounded-full transition-all duration-1000 relative"
                      style={{ width: `${p.progressPercentage}%` }}
                    >
                      <div className="absolute inset-0 bg-white/20 w-full h-full animate-[shimmer_2s_infinite]" style={{ backgroundImage: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.5), transparent)' }} />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
