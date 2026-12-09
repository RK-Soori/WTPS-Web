"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import ThemeToggle from "@/components/ThemeToggle";
import {
  KeyRound,
  Mail,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";

function ForgotPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const emailParam = searchParams.get("email");
    if (emailParam) {
      setEmail(emailParam);
    }
  }, [searchParams]);

  const handleSendResetLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!email.trim()) {
      setError("Please provide an email address.");
      return;
    }

    setLoading(true);

    try {
      await sendPasswordResetEmail(auth, email.trim());
      setSuccess("A password reset link has been sent to your email! Please check your inbox and follow the link to set a new password.");
    } catch (err: any) {
      const code = err.code || err?.cause?.code;
      if (code === "auth/user-not-found" || err.message?.includes("user-not-found")) {
        // For security, don't disclose if email exists or not
        setSuccess("If this email is registered in our system, a password reset link has been dispatched.");
      } else if (code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else {
        const cleanMsg = err.message?.replace(/^Firebase:\s*Error\s*\(auth\/[^)]+\)\.?\s*/i, "") || "Failed to send reset link. Please try again.";
        setError(cleanMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0b0f19] px-4 py-12 relative overflow-hidden font-sans transition-colors duration-200">
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggle variant="icon" />
      </div>

      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-cyan-500/10 dark:bg-cyan-500/15 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-purple-600/10 dark:bg-purple-600/15 rounded-full blur-[140px] pointer-events-none" />

      <div className="w-full max-w-md bg-white/90 dark:bg-slate-900/70 backdrop-blur-2xl p-8 sm:p-10 rounded-3xl shadow-xl shadow-slate-200/70 dark:shadow-[0_0_50px_rgba(6,182,212,0.15)] border border-slate-200/90 dark:border-slate-800/80 hover:border-cyan-500/40 dark:hover:border-cyan-500/30 transition-all duration-300 relative z-10">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <div className="bg-gradient-to-tr from-cyan-500/15 via-blue-500/15 to-purple-500/15 dark:from-cyan-500/20 dark:via-blue-500/20 dark:to-purple-500/20 p-4 rounded-2xl border border-cyan-500/30 text-cyan-600 dark:text-cyan-400 shadow-lg shadow-cyan-500/15 dark:shadow-cyan-500/20">
              <KeyRound className="w-10 h-10" />
            </div>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-cyan-800 to-blue-700 dark:from-white dark:via-cyan-100 dark:to-purple-200 bg-clip-text text-transparent">
            Reset Password
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 font-medium">
            Enter your work email to receive a secure password reset link
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl flex items-center gap-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-6 p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl flex items-center gap-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSendResetLink} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
              Work Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-4 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@wtps.com"
                className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-950/80 border border-slate-300 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold rounded-xl text-sm transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg shadow-cyan-500/20"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-white" />
                <span>Sending Reset Link...</span>
              </>
            ) : (
              <>
                <span>Send Reset Link</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 text-center pt-6 border-t border-slate-200 dark:border-slate-800/80">
          <button
            onClick={() => router.push("/login")}
            className="text-xs text-slate-600 dark:text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
          >
            Remember your password? <span className="text-cyan-600 dark:text-cyan-400 font-semibold underline decoration-cyan-500/30">Sign in</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0b0f19] text-cyan-600 dark:text-cyan-400">
          Loading...
        </div>
      }
    >
      <ForgotPasswordContent />
    </Suspense>
  );
}
