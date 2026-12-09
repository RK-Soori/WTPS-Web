"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import Image from "next/image";
import ThemeToggle from "@/components/ThemeToggle";
import {
  Clock,
  RefreshCw,
  LogOut,
  Sparkles,
  ShieldAlert,
} from "lucide-react";

export default function DiscoverPage() {
  const { user, logout, refreshUser } = useAuth();
  const router = useRouter();
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (user && user.role !== "None" && user.status !== "Pending") {
      if (user.role === "Admin") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
    }
  }, [user, router]);

  const handleCheckStatus = async () => {
    setChecking(true);
    try {
      await refreshUser();
    } finally {
      setTimeout(() => setChecking(false), 500);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 font-sans pb-16 relative overflow-hidden transition-colors duration-200">
      {/* Background Ambient Glow Orbs */}
      <div className="absolute top-0 left-1/3 w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 right-10 w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-[150px] pointer-events-none" />

      {/* Prominent Pending Banner at the Very Top */}
      <div className="w-full bg-white/90 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 backdrop-blur-xl px-4 py-4 sticky top-0 z-50 shadow-sm dark:shadow-2xl">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-600 dark:text-amber-400 animate-pulse shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-amber-900 dark:text-amber-200 tracking-wide flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                <span>Account Status: Pending Role Assignment</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 border border-amber-300 dark:border-amber-400/30 text-amber-800 dark:text-amber-300 text-xs uppercase font-mono">
                  Pending Approval
                </span>
              </h2>
              <p className="text-xs text-amber-700 dark:text-amber-300/80 font-medium mt-0.5">
                Please wait until the administrator assigns you a role.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggle variant="icon" />

            <button
              onClick={handleCheckStatus}
              disabled={checking}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 hover:bg-cyan-100 dark:hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 text-xs font-semibold backdrop-blur-md transition-all active:scale-95 cursor-pointer shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
              <span>{checking ? "Checking..." : "Refresh Role Status"}</span>
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 text-xs font-medium transition-all cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hero Header Section */}
      <div className="relative w-full h-[400px] md:h-[450px]">
        <Image
          src="/images/wwtp.jpg"
          alt="Wastewater Treatment Plant Aerial View"
          fill
          className="object-cover object-center"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-50 via-slate-50/85 to-transparent dark:from-[#0b0f19] dark:via-[#0b0f19]/80" />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-50 via-slate-50/65 to-transparent dark:from-[#0b0f19] dark:via-[#0b0f19]/60" />

        <div className="absolute inset-0 flex items-center">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-400 text-xs font-medium mb-4 backdrop-blur-md">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Welcome to WTPS Ecosystem</span>
              </div>
              <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight drop-shadow-sm">
                Hello, {user?.name || "Treatment Engineer"}
              </h1>
              <p className="text-base text-slate-700 dark:text-slate-300 mt-4 leading-relaxed max-w-xl">
                Your account has been successfully created. While the System Administrator configures your operational authorization level, explore the overview of industrial Waste Water &amp; Effluent Treatment operations below.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 -mt-10 relative z-10">

        <div className="mb-8 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <span className="text-cyan-600 dark:text-cyan-400">Water Treatment Process Overview</span>
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Learn about the fundamental stages of our purification and compliance workflows.
            </p>
          </div>
        </div>

        {/* Educational Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">

          {/* Card 1: Fundamental Stages */}
          <div className="bg-white/95 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden group hover:shadow-xl hover:border-cyan-500/40 transition-all duration-500 shadow-sm">
            <div className="relative h-64 w-full bg-slate-200 dark:bg-slate-900">
              <Image
                src="/images/images (1).jpg"
                alt="Coagulation, Sedimentation, Filtration, Disinfection"
                fill
                className="object-cover opacity-90 dark:opacity-80 group-hover:opacity-100 transition-opacity duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-white dark:from-slate-900 to-transparent" />
            </div>
            <div className="p-8 relative">
              <div className="absolute -top-6 left-8 bg-white dark:bg-slate-900 border border-cyan-300 dark:border-cyan-500/30 px-4 py-2 rounded-xl text-cyan-700 dark:text-cyan-400 font-mono text-xs shadow-lg backdrop-blur-xl">
                Core Process
              </div>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-2">Fundamental Stages</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
                The water purification process begins with <strong>Coagulation</strong>, where chemicals are added to bind dirt and dissolved particles. This is followed by <strong>Sedimentation</strong>, allowing the heavy flocs to settle to the bottom. The clear water then undergoes <strong>Filtration</strong> through layers of sand, gravel, and charcoal to remove smaller particles. Finally, <strong>Disinfection</strong> ensures the water is free of harmful pathogens and safe for discharge or reuse.
              </p>
            </div>
          </div>

          {/* Card 2: Treatment Workflows */}
          <div className="bg-white/95 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden group hover:shadow-xl hover:border-purple-500/40 transition-all duration-500 shadow-sm">
            <div className="relative h-64 w-full bg-slate-200 dark:bg-slate-900">
              <Image
                src="/images/treatment-sewage-sludge-process.webp"
                alt="Primary and Secondary Treatment Workflows"
                fill
                className="object-cover opacity-90 dark:opacity-80 group-hover:opacity-100 transition-opacity duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-white dark:from-slate-900 to-transparent" />
            </div>
            <div className="p-8 relative">
              <div className="absolute -top-6 left-8 bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-500/30 px-4 py-2 rounded-xl text-purple-700 dark:text-purple-400 font-mono text-xs shadow-lg backdrop-blur-xl">
                Workflow Architecture
              </div>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-2">Advanced Treatment Workflows</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
                The overarching architecture utilizes a multi-step approach. <strong>Primary Treatment</strong> physically removes large solids and floating materials in primary clarifiers. The effluent then flows into <strong>Secondary Treatment</strong> (Aeration Tanks), where biological processes degrade organic matter. The resulting <strong>Sludge Handling</strong> process involves thickening, digestion, and dewatering to efficiently manage solid waste while returning clean water to the ecosystem.
              </p>
            </div>
          </div>

        </div>

        {/* Notice Footer */}
        <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-cyan-500/20 p-6 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-cyan-50 dark:bg-cyan-500/10 rounded-full text-cyan-600 dark:text-cyan-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-slate-900 dark:text-white font-semibold text-sm">Role-Based System Access</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Your workspace will automatically upgrade on your next refresh once an Administrator assigns your role (Operator, Supervisor, Engineer, etc).
              </p>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center sm:text-right shrink-0 min-w-[200px]">
            <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-mono">Current Identity</div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1">{user?.email}</div>
            <div className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono mt-0.5">UID: {user?.uid?.substring(0, 12)}...</div>
          </div>
        </div>

      </div>
    </div>
  );
}
