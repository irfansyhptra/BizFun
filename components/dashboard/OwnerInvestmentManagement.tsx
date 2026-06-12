"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getStoredProfile } from "@/lib/auth/client";

type ActivityItem = {
  name?: string;
  quantity?: number;
  unit?: string;
  unitPrice?: number;
  total?: number;
  costType?: string;
};

type Activity = {
  _id?: string;
  milestone: string;
  name: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  proofRequirement?: string;
  isCompleted?: boolean;
  items?: ActivityItem[];
};

type Campaign = {
  _id: string;
  title: string;
  commodity?: string;
  businessCategory?: string;
  projectScale?: string;
  expectedOutcome?: string;
  targetAmount: number;
  currentAmount: number;
  status: "Funding" | "In_Progress" | "Completed" | "Failed";
  createdAt: string;
  investorCount: number;
  investmentTerms?: {
    minInvestment?: number;
    profitSharing?: number;
    fundingDeadline?: string;
  };
  activities?: Activity[];
};

type Summary = {
  totalFunded: number;
  totalInvestors: number;
  activeCount: number;
  completedCount: number;
};

type OwnerInvestmentManagementProps = {
  roleBasePath: "/umkm" | "/petani";
  ownerLabel: string;
};

const FILTERS = [
  { key: "all", label: "Semua" },
  { key: "ready", label: "Siap Pencairan" },
  { key: "running", label: "Berjalan" },
  { key: "completed", label: "Selesai" },
];

const fmt = (value: number) => new Intl.NumberFormat("id-ID").format(value || 0);
const fmtCompact = (value: number) => new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(value || 0);

const activityBudget = (activity: Activity) => (
  (activity.items || []).reduce((sum, item) => sum + Number(item.total || 0), 0)
);

const formatDate = (value?: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
};

const getMilestoneSummary = (project: Campaign) => {
  const activities = project.activities || [];
  const completed = activities.filter((activity) => activity.isCompleted).length;
  const current = activities.find((activity) => !activity.isCompleted) || activities[activities.length - 1] || null;
  return { activities, completed, current };
};

const isReadyForInvestmentManagement = (project: Campaign) => {
  const targetAmount = Number(project.targetAmount || 0);
  if (targetAmount <= 0) return false;

  const currentAmount = Number(project.currentAmount || 0);
  const minInvestment = Number(project.investmentTerms?.minInvestment || 10000);
  const remainingAmount = Math.max(0, targetAmount - currentAmount);

  return remainingAmount <= 0 || remainingAmount < minInvestment;
};

export default function OwnerInvestmentManagement({ roleBasePath, ownerLabel }: OwnerInvestmentManagementProps) {
  const [projects, setProjects] = useState<Campaign[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchProjects = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    try {
      const ownerId = getStoredProfile()?.id;
      const url = ownerId ? `/api/umkm/my-projects?ownerId=${encodeURIComponent(ownerId)}` : "/api/umkm/my-projects";
      const response = await fetch(url);
      const json = await response.json();

      if (json.success) {
        const fundedProjects = (json.data || []).filter((project: Campaign) => (
          isReadyForInvestmentManagement(project)
        ));

        setProjects(fundedProjects);
        setSummary(json.summary || null);
        setSelectedId((current) => current && fundedProjects.some((project: Campaign) => project._id === current)
          ? current
          : fundedProjects[0]?._id || null);
      }
    } catch (error) {
      console.error("Gagal memuat pengelolaan investasi:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
    const interval = window.setInterval(() => fetchProjects(false), 30000);
    return () => window.clearInterval(interval);
  }, [fetchProjects]);

  const filteredProjects = useMemo(() => projects.filter((project) => {
    const { activities, completed } = getMilestoneSummary(project);
    const allActivitiesDone = activities.length > 0 && completed === activities.length;

    if (filter === "ready") return project.status !== "Completed" && !allActivitiesDone;
    if (filter === "running") return project.status === "In_Progress" || (completed > 0 && !allActivitiesDone);
    if (filter === "completed") return project.status === "Completed" || allActivitiesDone;
    return true;
  }), [projects, filter]);

  const selectedProject = projects.find((project) => project._id === selectedId) || filteredProjects[0] || null;
  const totalEscrow = projects.reduce((sum, project) => sum + Number(project.currentAmount || 0), 0);
  const pendingDisbursementCount = projects.filter((project) => {
    const { activities, completed } = getMilestoneSummary(project);
    return activities.length === 0 || completed < activities.length;
  }).length;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 bg-white/70 border border-white/50 rounded-2xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            {[1, 2, 3].map((item) => <div key={item} className="h-32 bg-white/70 border border-white/50 rounded-2xl animate-pulse" />)}
          </div>
          <div className="lg:col-span-2 h-96 bg-white/70 border border-white/50 rounded-2xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-blue-dark font-plus tracking-tight flex items-center gap-2">
            <span className="material-symbols-outlined text-blue-main">account_balance</span>
            Pengelolaan Investasi & Pencairan
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Kelola dana proyek {ownerLabel} yang targetnya sudah terpenuhi atau sisa targetnya sudah di bawah minimum investasi, lalu ajukan pencairan sesuai bukti milestone.
          </p>
        </div>
        <button
          onClick={() => fetchProjects(true)}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 bg-white/80 border border-slate-200 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-bold hover:bg-white transition-colors shadow-sm disabled:opacity-60"
        >
          <span className={`material-symbols-outlined text-[18px] text-blue-main ${refreshing ? "animate-spin" : ""}`}>refresh</span>
          {refreshing ? "Memperbarui..." : "Perbarui Data"}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { icon: "verified", label: "Siap Dikelola", value: `${projects.length}`, sub: "pendanaan sudah ditutup" },
          { icon: "account_balance_wallet", label: "Dana Escrow", value: `Rp ${fmtCompact(totalEscrow)}`, sub: "siap dicairkan bertahap" },
          { icon: "groups", label: "Investor Aktif", value: `${summary?.totalInvestors || 0}`, sub: "dari semua proyek" },
          { icon: "pending_actions", label: "Butuh Milestone", value: `${pendingDisbursementCount}`, sub: "menunggu bukti progres" },
        ].map((stat) => (
          <div key={stat.label} className="bg-white/70 backdrop-blur-md border border-white/50 rounded-2xl p-5 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-main flex items-center justify-center mb-3">
              <span className="material-symbols-outlined text-[22px]">{stat.icon}</span>
            </div>
            <p className="text-2xl font-extrabold text-blue-dark leading-none">{stat.value}</p>
            <p className="text-xs font-bold text-slate-600 mt-1">{stat.label}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{stat.sub}</p>
          </div>
        ))}
      </div>

      <section className="bg-white/70 backdrop-blur-md border border-white/50 rounded-3xl p-5 sm:p-6 shadow-sm">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-main flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined">rule</span>
          </div>
          <div>
            <h2 className="font-extrabold text-blue-dark text-lg">Ketentuan Pencairan Dana Berbasis Milestone</h2>
            <p className="text-sm text-slate-500 mt-1">Dana tidak dicairkan sekaligus. Pemilik proyek wajib mengikuti rencana kegiatan agar investor dan admin bisa memantau penggunaan dana secara transparan.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {[
            { icon: "flag", title: "Pendanaan Ditutup", text: "Project masuk halaman ini setelah target tercapai atau sisa target sudah lebih kecil dari minimum investasi." },
            { icon: "fact_check", title: "Ikuti RAB", text: "Kegiatan harus berjalan sesuai milestone, item biaya, jadwal, dan bukti yang sudah direncanakan." },
            { icon: "upload_file", title: "Bukti Progres", text: "Setiap pencairan membutuhkan laporan, foto, nota, atau dokumen pendukung yang relevan." },
            { icon: "verified_user", title: "Validasi Bertahap", text: "Admin memverifikasi bukti sebelum dana milestone berikutnya dicairkan ke wallet." },
          ].map((rule) => (
            <div key={rule.title} className="rounded-2xl border border-slate-100 bg-white/60 p-4">
              <span className="material-symbols-outlined text-blue-main text-[20px]">{rule.icon}</span>
              <h3 className="font-bold text-slate-800 text-sm mt-2">{rule.title}</h3>
              <p className="text-xs text-slate-500 leading-relaxed mt-1">{rule.text}</p>
            </div>
          ))}
        </div>
      </section>

      {projects.length === 0 ? (
        <div className="text-center py-16 bg-white/70 backdrop-blur-md border border-white/50 rounded-3xl shadow-sm">
          <div className="w-20 h-20 bg-slate-50 rounded-3xl flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-4xl text-slate-300">hourglass_empty</span>
          </div>
          <h3 className="font-bold text-slate-800 text-lg mb-1">Belum Ada Project Siap Dikelola</h3>
          <p className="text-slate-500 text-sm mb-6 max-w-md mx-auto">
            Card project akan masuk ke halaman ini setelah pendanaan ditutup. Selama masih mencari pendanaan, project tetap dikelola dari Proyek Saya.
          </p>
          <Link href={`${roleBasePath}/my-projects`} className="inline-flex items-center gap-2 bg-blue-main text-white px-5 py-3 rounded-xl font-bold shadow-md hover:bg-blue-600 transition-colors">
            <span className="material-symbols-outlined text-[18px]">folder_special</span>
            Lihat Proyek Saya
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {FILTERS.map((item) => (
                <button
                  key={item.key}
                  onClick={() => setFilter(item.key)}
                  className={`whitespace-nowrap px-3 py-2 rounded-full text-xs font-bold transition-all ${
                    filter === item.key
                      ? "bg-blue-main text-white shadow-sm"
                      : "bg-white/70 text-slate-500 border border-white/50 hover:text-blue-main"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {filteredProjects.map((project) => {
              const { activities, completed, current } = getMilestoneSummary(project);
              const isActive = selectedProject?._id === project._id;
              const milestonePct = activities.length > 0 ? Math.round((completed / activities.length) * 100) : 0;

              return (
                <button
                  key={project._id}
                  onClick={() => setSelectedId(project._id)}
                  className={`w-full text-left bg-white/70 backdrop-blur-md border rounded-2xl p-4 shadow-sm transition-all hover:shadow-md ${
                    isActive ? "border-blue-main ring-2 ring-blue-main/20" : "border-white/50 hover:border-blue-100"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-blue-600">{project.businessCategory || project.commodity || "UMKM"}</p>
                      <h3 className="font-extrabold text-slate-800 leading-snug line-clamp-2 mt-1">{project.title}</h3>
                    </div>
                    <span className="shrink-0 text-[10px] font-extrabold text-blue-700 bg-blue-50 border border-blue-100 rounded-full px-2.5 py-1">
                      Tertutup
                    </span>
                  </div>
                  <div className="mt-4 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-blue-main to-[#10B981]" style={{ width: `${milestonePct}%` }} />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400 mt-2">
                    <span>{completed}/{activities.length || 0} milestone selesai</span>
                    <span className="font-bold text-blue-700">Rp {fmtCompact(project.currentAmount)}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-3">
                    Tahap berikutnya: <span className="font-bold text-slate-700">{current?.milestone || "Perencanaan belum tersedia"}</span>
                  </p>
                </button>
              );
            })}
          </div>

          {selectedProject && (
            <div className="xl:col-span-2 space-y-5">
              <section className="bg-white/70 backdrop-blur-md border border-white/50 rounded-3xl p-5 sm:p-6 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-blue-600">{selectedProject.businessCategory || selectedProject.commodity || "Project UMKM"}</p>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-blue-dark font-plus mt-1">{selectedProject.title}</h2>
                    <p className="text-sm text-slate-500 mt-1">{selectedProject.projectScale || selectedProject.expectedOutcome || "Pengelolaan usaha berbasis milestone"}</p>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/crowdfunding/${selectedProject._id}`} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition-colors">
                      <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                      Detail
                    </Link>
                    <Link href={`${roleBasePath}/wallet`} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-main text-white text-xs font-bold hover:bg-blue-600 transition-colors">
                      <span className="material-symbols-outlined text-[16px]">account_balance_wallet</span>
                      Wallet
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
                  {[
                    { label: "Dana Terkumpul", value: `Rp ${fmt(selectedProject.currentAmount)}` },
                    { label: "Target", value: `Rp ${fmt(selectedProject.targetAmount)}` },
                    { label: "Investor", value: `${selectedProject.investorCount} investor` },
                  ].map((item) => (
                    <div key={item.label} className="rounded-2xl bg-blue-50/60 border border-blue-100/70 p-4">
                      <p className="text-[11px] font-bold text-blue-600 uppercase tracking-wide">{item.label}</p>
                      <p className="text-base font-extrabold text-blue-dark mt-1 break-words">{item.value}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white/70 backdrop-blur-md border border-white/50 rounded-3xl p-5 sm:p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div>
                    <h3 className="font-extrabold text-blue-dark text-lg">Rencana Milestone Pencairan</h3>
                    <p className="text-sm text-slate-500 mt-1">Ajukan pencairan mengikuti urutan kegiatan dan nominal RAB yang sudah dibuat saat project dipublikasikan.</p>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-50 border border-blue-100 rounded-full px-3 py-1.5">
                    <span className="material-symbols-outlined text-[15px]">lock</span>
                    Escrow
                  </span>
                </div>

                {(selectedProject.activities || []).length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center">
                    <span className="material-symbols-outlined text-4xl text-slate-300">event_note</span>
                    <p className="font-bold text-slate-700 mt-2">Belum Ada Perencanaan Milestone</p>
                    <p className="text-sm text-slate-500 mt-1">Lengkapi RAB dan tahapan proyek agar pencairan dana bisa diajukan secara bertahap.</p>
                    <Link href={`${roleBasePath}/crowdfunding/${selectedProject._id}`} className="inline-flex mt-4 items-center gap-2 bg-blue-50 text-blue-700 border border-blue-100 px-4 py-2 rounded-xl text-sm font-bold hover:bg-blue-100 transition-colors">
                      <span className="material-symbols-outlined text-[16px]">edit</span>
                      Lengkapi Perencanaan
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {(selectedProject.activities || []).map((activity, index) => {
                      const budget = activityBudget(activity);
                      const isCurrent = !activity.isCompleted && !(selectedProject.activities || []).slice(0, index).some((item) => !item.isCompleted);

                      return (
                        <div key={activity._id || `${activity.milestone}-${index}`} className={`rounded-2xl border p-4 transition-colors ${
                          activity.isCompleted
                            ? "bg-blue-50/50 border-blue-100"
                            : isCurrent
                              ? "bg-amber-50/60 border-amber-200"
                              : "bg-white/60 border-slate-100"
                        }`}>
                          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                            <div className="flex gap-3 min-w-0">
                              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                activity.isCompleted ? "bg-blue-500 text-white" : isCurrent ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-500"
                              }`}>
                                <span className="material-symbols-outlined text-[19px]">{activity.isCompleted ? "check" : "flag"}</span>
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="font-extrabold text-slate-800">{activity.milestone}</h4>
                                  <span className={`text-[10px] font-extrabold rounded-full px-2 py-0.5 ${
                                    activity.isCompleted ? "bg-blue-100 text-blue-700" : isCurrent ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500"
                                  }`}>
                                    {activity.isCompleted ? "Selesai" : isCurrent ? "Siap Diproses" : "Menunggu"}
                                  </span>
                                </div>
                                <p className="text-sm font-bold text-slate-700 mt-1">{activity.name}</p>
                                {activity.description && <p className="text-xs text-slate-500 leading-relaxed mt-1">{activity.description}</p>}
                                <p className="text-[11px] text-slate-400 mt-2">{formatDate(activity.startDate)} - {formatDate(activity.endDate)}</p>
                              </div>
                            </div>
                            <div className="md:text-right shrink-0">
                              <p className="text-[11px] uppercase tracking-wide font-bold text-slate-400">Nominal RAB</p>
                              <p className="font-extrabold text-blue-dark">Rp {fmt(budget)}</p>
                            </div>
                          </div>

                          <div className="mt-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] gap-3 items-end">
                            <div className="rounded-xl bg-white/70 border border-white/60 px-4 py-3">
                              <p className="text-[11px] uppercase tracking-wide font-bold text-slate-400 mb-1">Bukti yang Dibutuhkan</p>
                              <p className="text-sm font-semibold text-slate-700">{activity.proofRequirement || "Laporan progres, foto kegiatan, dan bukti pengeluaran sesuai RAB."}</p>
                            </div>
                            <Link
                              href={`${roleBasePath}/wallet`}
                              className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold transition-colors ${
                                activity.isCompleted
                                  ? "bg-slate-100 text-slate-400 pointer-events-none"
                                  : isCurrent
                                    ? "bg-blue-main text-white hover:bg-blue-600"
                                    : "bg-slate-100 text-slate-400 pointer-events-none"
                              }`}
                            >
                              <span className="material-symbols-outlined text-[17px]">payments</span>
                              {activity.isCompleted ? "Sudah Dicairkan" : isCurrent ? "Ajukan Pencairan" : "Menunggu Tahap"}
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
