"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import LoginPage from "./login/page";

export default function RootPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    let currentUser = user;
    if (!currentUser && typeof window !== "undefined") {
      const stored = localStorage.getItem("user");
      if (stored) {
        try {
          currentUser = JSON.parse(stored);
        } catch (e) {
          console.warn("Failed to parse stored user profile", e);
        }
      }
    }

    if (currentUser) {
      if (currentUser.isVerified === false) {
        router.replace(`/verify-email?email=${encodeURIComponent(currentUser.email)}`);
      } else if (currentUser.role === "None" || currentUser.status === "Pending") {
        router.replace("/discover");
      } else if (currentUser.role === "Admin") {
        router.replace("/admin");
      } else {
        router.replace("/dashboard");
      }
    }
  }, [user, loading, router]);

  if (loading || user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0b0f19] text-cyan-600 dark:text-cyan-400">
        <div className="w-6 h-6 border-2 border-current border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <LoginPage />;
}
