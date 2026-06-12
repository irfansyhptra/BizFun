"use client";

export type StoredProfile = {
  id?: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  role?: string;
  kycStatus?: string;
};

export const PROFILE_STORAGE_KEY = "freshchain_profile";

const normalizeProfile = (profile: Partial<StoredProfile>): StoredProfile => ({
  id: profile.id,
  name: profile.name || "",
  email: profile.email || "",
  phone: profile.phone || "",
  address: profile.address || "",
  role: profile.role,
  kycStatus: profile.kycStatus,
});

export function saveStoredProfile(profile: Partial<StoredProfile>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(normalizeProfile(profile)));
}

export function getStoredProfile(): StoredProfile | null {
  if (typeof window === "undefined") return null;

  try {
    const savedProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
    return savedProfile ? normalizeProfile(JSON.parse(savedProfile)) : null;
  } catch {
    localStorage.removeItem(PROFILE_STORAGE_KEY);
    return null;
  }
}

export function clearStoredSession() {
  if (typeof window === "undefined") return;

  localStorage.removeItem(PROFILE_STORAGE_KEY);
  localStorage.removeItem("freshchain_pending_checkout");
}

export async function logoutAndRedirect() {
  clearStoredSession();

  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {
    // Local storage is already cleared; still redirect below.
  }

  window.location.href = "/";
}
