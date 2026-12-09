import React from "react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // suppressHydrationWarning silences mismatches caused by browser extensions
  // (e.g. bis_skin_checked="1") that inject attributes before React hydrates.
  return <div suppressHydrationWarning className="min-h-screen bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-gray-100 print:bg-white print:min-h-0 transition-colors duration-200">{children}</div>;
}
