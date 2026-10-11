"use client";

import React from "react";
import {
  LayoutDashboard,
  ClipboardList,
  Boxes,
  ShieldCheck,
  FileText,
  Wrench,
  CalendarClock,
  LogOut,
  Sparkles,
  Droplets,
  UserCircle,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import NotificationCenter from "@/components/NotificationCenter";

interface SidebarProps {
  userRole: string;
  userName: string;
  userEmail: string;
  onLogout: () => void;
  // activeTab only applies when on /dashboard
  activeTab?: string;
  onTabSelect?: (tab: string) => void;
}

export default function Sidebar({
  userRole,
  userName,
  userEmail,
  onLogout,
  activeTab,
  onTabSelect,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const isAdmin = userRole === "Admin";

  const handleNavClick = (item: { id: string; href?: string }) => {
    if (item.href) {
      router.push(item.href);
      return;
    }
    if (pathname !== "/dashboard") {
      router.push("/dashboard");
    } else if (onTabSelect) {
      onTabSelect(item.id);
    }
  };

  const navItems = [
    {
      id: "overview",
      label: "Dashboard Metrics",
      icon: LayoutDashboard,
      visible: true,
    },
    {
      id: "roster",
      label: "Roster Management",
      icon: CalendarClock,
      visible: true,
      href: "/roster-management",
    },
    {
      id: "operator",
      label: "Operator Log",
      icon: ClipboardList,
      visible: true,
    },
    {
      id: "inventory",
      label: "Inventory",
      icon: Boxes,
      visible: true,
    },
    {
      id: "compliance",
      label: "Compliance",
      icon: ShieldCheck,
      visible: true,
    },
    {
      id: "consultant",
      label: "Consultants Log",
      icon: FileText,
      visible: userRole !== "Operator", // Hidden for operators as per original logic
    },
    {
      id: "maintenance",
      label: "Maintenance Logs",
      icon: Wrench,
      visible: true,
    },
  ];

  return (
    <div className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-screen flex flex-col shrink-0 text-slate-800 dark:text-slate-300 transition-colors duration-200">
      {/* Sidebar Header */}
      <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400">
            <Droplets className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-900 dark:text-white tracking-wide">WTPS Portal</h1>
            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-mono bg-blue-500/10 px-1.5 py-0.5 rounded mt-0.5 inline-block">
              {userRole}
            </span>
          </div>
        </div>
        <NotificationCenter />
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        <div className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2 px-3">
          Menu
        </div>

        {navItems
          .filter((item) => item.visible)
          .map((item) => {
            const Icon = item.icon;
            const isActive = item.href
              ? pathname.startsWith(item.href)
              : pathname === "/dashboard" && activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                  isActive
                    ? "bg-blue-600 text-white shadow-md shadow-blue-900/20"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-slate-500 dark:text-slate-400"}`} />
                {item.label}
              </button>
            );
          })}

        {isAdmin && (
          <>
            <div className="mt-8 mb-2 px-3 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              Administration
            </div>
            <button
              onClick={() => router.push("/admin")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                pathname === "/admin"
                  ? "bg-purple-600 text-white shadow-md shadow-purple-900/20"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Sparkles className={`w-4 h-4 ${pathname === "/admin" ? "text-white" : "text-purple-500 dark:text-purple-400"}`} />
              Admin Console
            </button>
          </>
        )}
      </div>

      {/* Sidebar Footer (Theme Toggle, User Info & Logout) */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 transition-colors duration-200">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-800 dark:text-white font-bold text-xs border border-slate-300 dark:border-slate-700">
            {userName ? userName.charAt(0).toUpperCase() : "U"}
          </div>
          <div className="overflow-hidden">
            <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{userName}</div>
            <div className="text-[10px] text-slate-500 truncate">{userEmail}</div>
          </div>
        </div>
        
        {/* Theme Toggle Button */}
        <div className="mb-2">
          <ThemeToggle variant="sidebar" />
        </div>

        <button
          onClick={() => router.push("/profile")}
          className={`w-full flex items-center justify-center gap-2 px-3 py-2 mb-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${
            pathname === "/profile"
              ? "bg-blue-600/10 dark:bg-blue-600/20 text-blue-600 dark:text-blue-400 border border-blue-500/30"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-transparent"
          }`}
        >
          <UserCircle className="w-4 h-4" />
          My Profile
        </button>

        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 hover:text-rose-700 dark:hover:text-rose-300 text-sm font-medium transition-all cursor-pointer border border-rose-500/20"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
