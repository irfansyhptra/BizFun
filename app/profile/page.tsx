"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { getStoredProfile, logoutAndRedirect, saveStoredProfile } from "@/lib/auth/client";

export default function ProfilePage() {
  const [profile, setProfile] = useState({
    name: "",
    phone: "",
    email: "",
    address: ""
  });

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const savedProfile = getStoredProfile();
    if (savedProfile) {
      const frame = window.requestAnimationFrame(() => {
        setProfile({
          name: savedProfile.name,
          phone: savedProfile.phone,
          email: savedProfile.email,
          address: savedProfile.address,
        });
      });

      return () => window.cancelAnimationFrame(frame);
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setProfile(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSave = () => {
    setIsSaving(true);
    // Simulate API call
    setTimeout(() => {
      const savedProfile = getStoredProfile();
      saveStoredProfile({ ...savedProfile, ...profile });
      setIsEditing(false);
      setIsSaving(false);
      alert("Profil berhasil diperbarui. Alamat ini akan digunakan untuk pengiriman.");
    }, 800);
  };

  return (
    <div className="bg-frosted-white text-slate-gray font-inter min-h-screen relative overflow-x-hidden antialiased">
      {/* Background Decorators */}
      <div className="fixed top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-light/30 rounded-full blur-[120px] pointer-events-none z-0" />
      
      {/* Top Navbar */}
      <header className="sticky top-0 w-full z-50 bg-white/70 backdrop-blur-xl border-b border-white/50 shadow-sm transition-all mb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4 lg:gap-8">
            <Link href="/" className="text-2xl font-extrabold text-blue-dark tracking-tight font-plus">
              BizFun
            </Link>
            <nav className="hidden md:flex gap-6">
              <Link href="/marketplace" className="text-slate-500 hover:text-blue-dark font-medium text-sm py-2 transition-colors">
                Marketplace
              </Link>
              <Link href="/crowdfunding" className="text-slate-500 hover:text-blue-dark font-medium text-sm py-2 transition-colors">
                Projects
              </Link>
              <Link href="/traceability" className="text-slate-500 hover:text-blue-dark font-medium text-sm py-2 transition-colors">
                Traceability
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <button className="p-2 text-slate-500 hover:bg-slate-100 rounded-full transition-colors relative">
              <span className="material-symbols-outlined">notifications</span>
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border border-white" />
            </button>
            <Link href="/investor/dashboard" className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-blue-main bg-blue-50 border border-blue-100 px-4 py-2.5 rounded-xl hover:bg-blue-100 transition-colors shadow-sm">
                <span className="material-symbols-outlined text-[18px]">show_chart</span>
                Kelola Investasi
            </Link>
            <Link href="/marketplace/orders" title="Keranjang & Pesanan" className="relative hidden sm:flex items-center p-2 text-slate-500 hover:text-blue-main hover:bg-blue-50 rounded-full transition-all">
                <span className="material-symbols-outlined text-[26px]">shopping_cart</span>
            </Link>
            <button className="hidden sm:flex items-center gap-2 bg-blue-main text-white px-5 py-2.5 rounded-xl font-semibold shadow-md shadow-blue-main/20 hover:opacity-90 active:scale-95 transition-all text-sm">
              <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
              <span>Saldo</span>
            </button>
            <Link href="/profile" className="w-10 h-10 rounded-full border-2 border-blue-main shadow-sm overflow-hidden hover:ring-2 hover:ring-blue-main transition-all">
              <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name || "User")}&background=10B981&color=fff`} alt="Avatar" className="w-full h-full object-cover" />
            </Link>
            <button
              onClick={logoutAndRedirect}
              aria-label="Keluar"
              title="Keluar"
              className="inline-flex items-center justify-center sm:justify-start gap-1.5 w-10 sm:w-auto h-10 sm:h-auto text-sm font-semibold text-slate-500 hover:text-rose-600 bg-white border border-slate-200/70 sm:px-4 sm:py-2.5 rounded-xl hover:bg-rose-50 hover:border-rose-100 transition-colors shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10 w-full">
        <div className="bg-white/80 backdrop-blur-md rounded-3xl shadow-sm border border-slate-200/60 p-8 sm:p-10 mb-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 mb-8 border-b border-slate-100 pb-8">
            <div className="flex items-center gap-6">
              <div className="w-24 h-24 rounded-full border-4 border-white shadow-md overflow-hidden bg-blue-100 shrink-0">
                <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name || "User")}&background=10B981&color=fff`} alt="Profile" className="w-full h-full object-cover" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-blue-dark font-plus">{profile.name || "Profil Pengguna"}</h1>
                <p className="text-slate-500 font-medium mt-1">{profile.email || "Email belum tersedia"}</p>
                <div className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-full">
                   <span className="material-symbols-outlined text-[14px]">verified_user</span>
                   Akun Terverifikasi
                </div>
              </div>
            </div>
            {!isEditing && (
              <button 
                onClick={() => setIsEditing(true)}
                className="w-full sm:w-auto px-5 py-2.5 bg-white border border-slate-200 text-slate-700 font-semibold rounded-xl hover:bg-slate-50 shadow-sm transition-all flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">edit</span>
                Edit Profil
              </button>
            )}
          </div>

          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Nama Lengkap</label>
                <input 
                  type="text" 
                  name="name"
                  value={profile.name}
                  onChange={handleChange}
                  disabled={!isEditing}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 disabled:opacity-70 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Email</label>
                <input 
                  type="email" 
                  name="email"
                  value={profile.email}
                  onChange={handleChange}
                  disabled={!isEditing}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 disabled:opacity-70 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                />
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">No. Handphone (WhatsApp)</label>
              <input 
                type="text" 
                name="phone"
                value={profile.phone}
                onChange={handleChange}
                disabled={!isEditing}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 disabled:opacity-70 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium max-w-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-blue-500">location_on</span>
                Alamat Pengiriman Utama
              </label>
              <textarea 
                name="address"
                value={profile.address}
                onChange={handleChange}
                disabled={!isEditing}
                rows={3}
                placeholder="Alamat lengkap beserta RT/RW dan kodepos..."
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 disabled:opacity-70 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all resize-none font-medium"
              />
              <p className="text-xs text-slate-400 mt-2">
                * Alamat ini akan digunakan secara otomatis saat Anda melakukan checkout di Marketplace. 
              </p>
            </div>
          </div>

          {isEditing && (
            <div className="mt-8 pt-8 border-t border-slate-100 flex items-center justify-end gap-3">
               <button 
                  onClick={() => setIsEditing(false)}
                  className="px-6 py-3 bg-white border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 shadow-sm transition-all"
               >
                  Batal
               </button>
               <button 
                  onClick={handleSave}
                  disabled={isSaving}
                  className="px-6 py-3 bg-blue-main text-white font-bold rounded-xl hover:bg-blue-600 shadow-md transition-all flex items-center gap-2 disabled:opacity-70"
               >
                  {isSaving ? "Menyimpan..." : "Simpan Perubahan"}
               </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
