"use client";

import React, { useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import ThemeToggle from "@/components/ThemeToggle";
import { CheckCircle2, ArrowRight } from "lucide-react";

function VerifyEmailContent() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => {
      if (user?.role === "Admin") {
        router.push("/admin");
      } else if (user?.role === "None" || user?.status === "Pending") {
        router.push("/discover");
      } else if (user) {
        router.push("/dashboard");
      } else {
        router.push("/login");
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [user, loading, router]);

  const handleContinue = () => {
    if (user?.role === "Admin") {
      router.push("/admin");
    } else if (user?.role === "None" || user?.status === "Pending") {
      router.push("/discover");
    } else if (user) {
      router.push("/dashboard");
    } else {
      router.push("/login");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0b0f19] px-4 py-12 relative overflow-hidden font-sans transition-colors duration-200">
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggle variant="icon" />
      </div>

      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-cyan-500/10 dark:bg-cyan-500/15 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-purple-600/10 dark:bg-purple-600/15 rounded-full blur-[140px] pointer-events-none" />

      <div className="w-full max-w-md bg-white/90 dark:bg-slate-900/70 backdrop-blur-2xl p-8 sm:p-10 rounded-3xl shadow-xl shadow-slate-200/70 dark:shadow-[0_0_50px_rgba(6,182,212,0.15)] border border-slate-200/90 dark:border-slate-800/80 transition-all duration-300 relative z-10 text-center">
        <div className="flex justify-center mb-6">
          <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-4 rounded-2xl text-emerald-600 dark:text-emerald-400 shadow-lg shadow-emerald-500/15 dark:shadow-emerald-500/20">
            <CheckCircle2 className="w-12 h-12" />
          </div>
        </div>

        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-2">
          Account Verified
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
          Email OTP verification is no longer required. Your account is active and verified. Redirecting you to the portal...
        </p>

        <button
          onClick={handleContinue}
          className="w-full py-3 px-4 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold rounded-xl text-sm transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
        >
          <span>Continue to Portal</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0b0f19] text-cyan-600 dark:text-cyan-400">
          Loading...
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
