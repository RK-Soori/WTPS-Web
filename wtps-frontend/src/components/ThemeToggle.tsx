"use client";

import React from "react";
import { useTheme } from "@/context/ThemeContext";
import { Sun, Moon } from "lucide-react";

interface ThemeToggleProps {
  variant?: "icon" | "button" | "sidebar";
  className?: string;
}

export default function ThemeToggle({
  variant = "icon",
  className = "",
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  if (variant === "sidebar") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-shadow cursor-pointer bg-slate-200 text-slate-800 hover:bg-slate-300 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white ${className}`}
        title={`Switch to ${isDark ? "Light" : "Dark"} Mode`}
        aria-label="Toggle Theme"
      >
        <div className="flex items-center gap-2">
          <Moon className="w-4 h-4 text-cyan-400 hidden dark:inline" />
          <Sun className="w-4 h-4 text-amber-500 inline dark:hidden" />
          <span className="hidden dark:inline">Dark Theme</span>
          <span className="inline dark:hidden">Light Theme</span>
        </div>
        <span className="text-[10px] px-1.5 py-0.5 rounded font-mono uppercase bg-slate-300/80 text-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
          <span className="hidden dark:inline">Dark</span>
          <span className="inline dark:hidden">Light</span>
        </span>
      </button>
    );
  }

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-shadow cursor-pointer shadow-sm bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-700 ${className}`}
        title={`Switch to ${isDark ? "Light" : "Dark"} Mode`}
        aria-label="Toggle Theme"
      >
        <Sun className="w-3.5 h-3.5 text-amber-400 hidden dark:inline" />
        <span className="hidden dark:inline">Light Mode</span>
        <Moon className="w-3.5 h-3.5 text-blue-600 inline dark:hidden" />
        <span className="inline dark:hidden">Dark Mode</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`p-2 rounded-lg border transition-shadow cursor-pointer shadow-sm bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:bg-slate-800/80 dark:border-slate-700 dark:text-amber-400 dark:hover:bg-slate-700 dark:hover:text-amber-300 ${className}`}
      title={`Switch to ${isDark ? "Light" : "Dark"} Mode`}
      aria-label="Toggle Theme"
    >
      <Sun className="w-4 h-4 text-amber-400 hidden dark:inline" />
      <Moon className="w-4 h-4 text-blue-600 inline dark:hidden" />
    </button>
  );
}
