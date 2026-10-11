import React from "react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // suppressHydrationWarning silences mismatches caused by browser extensions
  // (e.g. bis_skin_checked="1") that inject attributes before React hydrates.
  return <div suppressHydrationWarning className="min-h-screen bg-[#0b0f19]">{children}</div>;
}
