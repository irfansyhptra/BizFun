"use client";

import React, { useEffect, useState } from 'react';

type BusinessProject = {
  id: string;
  projectId: string;
  title: string;
  status: string;
  fundingGoal: string;
  currentFunding: string;
  progress: number;
  completionDate: string; // was harvestDate
  trackingId: string; // was traceabilityId
  businessCategory?: string;
};

export default function ActiveProjects() {
  const [projects, setProjects] = useState<BusinessProject[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await fetch('/api/umkm/projects?status=Funding&status=In_Progress');
        const json = await res.json();
        if (json.success) {
          setProjects(json.data);
        }
      } catch (error) {
        console.error("Failed to fetch active business projects:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, []);

  return (
    <div className="bg-white/60 backdrop-blur-xl border border-white/50 rounded-2xl p-6 shadow-sm mb-8">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-plus font-bold text-blue-dark flex items-center gap-2">
          <span className="material-symbols-outlined text-blue-main">business_center</span>
          Active Business Projects
        </h2>
        <button className="text-sm font-semibold text-blue-main hover:underline flex items-center gap-1">
          View All <span className="material-symbols-outlined text-sm">arrow_forward</span>
        </button>
      </div>

      {loading ? (
        <div className="text-center py-8 text-slate-gray">
          <span className="material-symbols-outlined animate-spin text-3xl text-blue-main mb-2 block mx-auto">progress_activity</span>
          Loading active business projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="text-center py-8 text-slate-gray">
          <span className="material-symbols-outlined text-4xl text-slate-gray/40 mb-2 block">work_outline</span>
          <p>No active UMKM projects found.</p>
          <p className="text-sm mt-1">Create your first business project to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {projects.map((proj) => (
            <div key={proj.id || proj.projectId} className="bg-white/70 border border-white/60 p-5 rounded-xl shadow-sm hover:shadow-md transition-all group">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <span className="text-xs font-bold text-slate-gray">{proj.projectId}</span>
                  {proj.businessCategory && (
                    <span className="ml-2 text-xs bg-blue-main/10 text-blue-main px-2 py-0.5 rounded-full font-semibold">
                      {proj.businessCategory}
                    </span>
                  )}
                  <h3 className="text-lg font-bold text-blue-dark leading-tight mt-1">{proj.title}</h3>
                </div>
                <span className={`px-2 py-1 text-[10px] font-bold rounded-lg ${
                  proj.status === 'Funding' ? 'bg-amber-100 text-amber-700' : 'bg-blue-main/20 text-blue-main'
                }`}>
                  {proj.status}
                </span>
              </div>

              <div className="mb-4">
                <div className="flex justify-between text-xs text-slate-gray mb-1 font-semibold">
                  <span>Funding Progress</span>
                  <span>{proj.progress}%</span>
                </div>
                <div className="w-full bg-slate-gray/10 rounded-full h-2 overflow-hidden">
                  <div 
                    className="bg-gradient-to-r from-blue-main to-[#10B981] h-2 rounded-full" 
                    style={{ width: `${proj.progress}%` }}
                  ></div>
                </div>
                <div className="flex justify-between text-xs mt-1 text-slate-gray">
                  <span>{proj.currentFunding}</span>
                  <span>{proj.fundingGoal}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm mt-4 border-t border-slate-gray/10 pt-4">
                <div>
                  <p className="text-xs text-slate-gray mb-1">Est. Completion</p>
                  <p className="font-semibold text-blue-dark">{proj.completionDate}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-gray mb-1">Tracking ID</p>
                  <p className="font-mono text-xs text-blue-main font-bold bg-blue-main/5 p-1 inline-block rounded">{proj.trackingId}</p>
                </div>
              </div>
              
              <button className="w-full mt-4 bg-blue-main/10 hover:bg-blue-main/20 text-blue-main font-bold py-2 rounded-xl transition-all text-sm">
                Update Status Tracking
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
