"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import Image from "next/image";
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

  const handleCheckStatus = async () => {
    setChecking(true);
    await refreshUser();
    setTimeout(() => {
      setChecking(false);
      if (user && user.role !== "None" && user.status !== "Pending") {
        if (user.role === "Admin") {
          router.push("/admin");
        } else {
          router.push("/dashboard");
        }
      }
    }, 800);
  };

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans pb-16 relative overflow-hidden">
      {/* Background Ambient Glow Orbs */}
      <div className="absolute top-0 left-1/3 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 right-10 w-[500px] h-[500px] bg-secondary/10 rounded-full blur-[150px] pointer-events-none" />

      {/* Prominent Pending Banner at the Very Top */}
      <div className="w-full glass border-b border-primary/20 backdrop-blur-xl px-4 py-4 sticky top-0 z-50 shadow-2xl">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 animate-pulse shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-amber-200 tracking-wide flex items-center gap-2 justify-center sm:justify-start">
                <span>Account Status: Pending Role Assignment</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs uppercase font-mono">
                  Pending Approval
                </span>
              </h2>
              <p className="text-xs text-amber-300/80 font-medium mt-0.5">
                Please wait until the administrator assigns you a role.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleCheckStatus}
              disabled={checking}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/10 border border-primary/30 hover:bg-primary/20 text-primary text-xs font-semibold backdrop-blur-md transition-all active:scale-95 cursor-pointer neon-blue-glow"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
              <span>{checking ? "Checking..." : "Refresh Role Status"}</span>
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-destructive/10 border border-destructive/30 hover:bg-destructive/20 text-destructive text-xs font-medium transition-all cursor-pointer"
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
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/60 to-transparent" />
        
        <div className="absolute inset-0 flex items-center">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-medium mb-4 backdrop-blur-md">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Welcome to WTPS Ecosystem</span>
              </div>
              <h1 className="text-4xl md:text-5xl font-extrabold text-foreground tracking-tight drop-shadow-lg">
                Hello, {user?.name || "Treatment Engineer"}
              </h1>
              <p className="text-base text-muted-foreground mt-4 leading-relaxed max-w-xl">
                Your account has been successfully created. While the System Administrator configures your operational authorization level, explore the overview of industrial Waste Water & Effluent Treatment operations below.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 -mt-10 relative z-10">
        
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground tracking-tight flex items-center gap-2">
              <span className="text-neon-blue">Water Treatment Process Overview</span>
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Learn about the fundamental stages of our purification and compliance workflows.
            </p>
          </div>
        </div>

        {/* Educational Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
          
          {/* Card 1: Fundamental Stages */}
          <div className="glass rounded-3xl overflow-hidden group hover:neon-blue-glow transition-all duration-500">
            <div className="relative h-64 w-full bg-slate-900">
              <Image 
                src="/images/images (1).jpg" 
                alt="Coagulation, Sedimentation, Filtration, Disinfection" 
                fill 
                className="object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent" />
            </div>
            <div className="p-8 relative">
              <div className="absolute -top-6 left-8 bg-background border border-primary/30 px-4 py-2 rounded-xl text-primary font-mono text-xs shadow-lg backdrop-blur-xl">
                Core Process
              </div>
              <h3 className="text-2xl font-bold text-foreground mt-2">Fundamental Stages</h3>
              <p className="text-sm text-muted-foreground mt-3 leading-relaxed">
                The water purification process begins with <strong>Coagulation</strong>, where chemicals are added to bind dirt and dissolved particles. This is followed by <strong>Sedimentation</strong>, allowing the heavy flocs to settle to the bottom. The clear water then undergoes <strong>Filtration</strong> through layers of sand, gravel, and charcoal to remove smaller particles. Finally, <strong>Disinfection</strong> ensures the water is free of harmful pathogens and safe for discharge or reuse.
              </p>
            </div>
          </div>

          {/* Card 2: Treatment Workflows */}
          <div className="glass rounded-3xl overflow-hidden group hover:neon-purple-glow transition-all duration-500">
            <div className="relative h-64 w-full bg-slate-900">
              <Image 
                src="/images/treatment-sewage-sludge-process.webp" 
                alt="Primary and Secondary Treatment Workflows" 
                fill 
                className="object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent" />
            </div>
            <div className="p-8 relative">
              <div className="absolute -top-6 left-8 bg-background border border-secondary-foreground/30 px-4 py-2 rounded-xl text-secondary-foreground font-mono text-xs shadow-lg backdrop-blur-xl">
                Workflow Architecture
              </div>
              <h3 className="text-2xl font-bold text-foreground mt-2">Advanced Treatment Workflows</h3>
              <p className="text-sm text-muted-foreground mt-3 leading-relaxed">
                The overarching architecture utilizes a multi-step approach. <strong>Primary Treatment</strong> physically removes large solids and floating materials in primary clarifiers. The effluent then flows into <strong>Secondary Treatment</strong> (Aeration Tanks), where biological processes degrade organic matter. The resulting <strong>Sludge Handling</strong> process involves thickening, digestion, and dewatering to efficiently manage solid waste while returning clean water to the ecosystem.
              </p>
            </div>
          </div>

        </div>

        {/* Notice Footer */}
        <div className="glass-panel p-6 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6 border-primary/20">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-full text-primary">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-foreground font-semibold text-sm">Role-Based System Access</h4>
              <p className="text-xs text-muted-foreground mt-1">
                Your workspace will automatically upgrade on your next refresh once an Administrator assigns your role (Operator, Supervisor, Engineer, etc).
              </p>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-background/50 border border-white/5 text-center sm:text-right shrink-0 min-w-[200px]">
            <div className="text-[10px] text-muted-foreground uppercase font-mono">Current Identity</div>
            <div className="text-xs font-semibold text-foreground mt-1">{user?.email}</div>
            <div className="text-[10px] text-primary font-mono mt-0.5">UID: {user?.uid?.substring(0, 12)}...</div>
          </div>
        </div>

      </div>
    </div>
  );
}
