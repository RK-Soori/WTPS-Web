"use client";

import React, { useState, useRef, useEffect } from "react";
import { useNotifications, NotificationItem } from "@/context/NotificationContext";
import {
  Bell,
  Check,
  Calendar,
  Clock,
  AlertTriangle,
  FileText,
  CheckCircle2,
  X,
  Droplets,
} from "lucide-react";

export default function NotificationCenter() {
  const { notifications, unreadCount, markAsRead, loading } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<"all" | "unread">("all");
  const [processingId, setProcessingId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Filter notifications based on tab
  const displayedNotifications = notifications.filter((notif) => {
    if (activeFilter === "unread") return !notif.isRead;
    return true; // "all" preserves full notification history
  });

  const handleMarkAsRead = async (id: string) => {
    setProcessingId(id);
    try {
      await markAsRead(id);
    } finally {
      setProcessingId(null);
    }
  };

  // Helper to format timestamps gracefully
  const formatTimeAgo = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch {
      return "Recently";
    }
  };

  // Render icon based on notification type
  const renderTypeIcon = (type?: string) => {
    switch (type) {
      case "roster_assignment":
      case "roster_replacement":
      case "roster_replacement_confirmed":
        return <Calendar className="w-4 h-4 text-blue-500" />;
      case "leave_submitted":
      case "leave_reviewed":
      case "leave_pending_consultant":
        return <Clock className="w-4 h-4 text-amber-500" />;
      case "leave_approved":
        return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case "leave_rejected":
      case "compliance_violation":
      case "low_stock":
        return <AlertTriangle className="w-4 h-4 text-rose-500" />;
      default:
        return <Droplets className="w-4 h-4 text-cyan-500" />;
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      {/* Bell Icon Trigger Button */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        title="Notifications"
        aria-label="View notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center px-1 rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-sm animate-pulse">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl z-50 overflow-hidden flex flex-col max-h-[540px] animate-fadeIn">
          {/* Header */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm">Notifications</h3>
              {unreadCount > 0 ? (
                <span className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs px-2 py-0.5 rounded-full font-medium">
                  {unreadCount} unread
                </span>
              ) : (
                <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs px-2 py-0.5 rounded-full">
                  All caught up
                </span>
              )}
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-md cursor-pointer"
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-4 text-xs font-medium">
            <button
              onClick={() => setActiveFilter("all")}
              className={`pb-2 border-b-2 transition-colors cursor-pointer ${
                activeFilter === "all"
                  ? "border-blue-600 text-blue-600 dark:text-blue-400 font-semibold"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              All History ({notifications.length})
            </button>
            <button
              onClick={() => setActiveFilter("unread")}
              className={`pb-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeFilter === "unread"
                  ? "border-blue-600 text-blue-600 dark:text-blue-400 font-semibold"
                  : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <span>Unread</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 bg-rose-500 text-white rounded-full text-[10px] font-bold">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>

          {/* Notifications List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                Loading notifications...
              </div>
            ) : displayedNotifications.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                <Bell className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2 opacity-50" />
                {activeFilter === "unread" ? (
                  <p>You have no unread notifications.</p>
                ) : (
                  <p>No notifications in your history yet.</p>
                )}
              </div>
            ) : (
              displayedNotifications.map((notif) => {
                const isUnread = !notif.isRead;
                const isProcessing = processingId === notif.id;

                return (
                  <div
                    key={notif.id}
                    className={`p-4 transition-colors ${
                      isUnread
                        ? "bg-blue-50/70 dark:bg-blue-950/25 border-l-4 border-l-blue-500"
                        : "bg-white dark:bg-slate-900 border-l-4 border-l-transparent opacity-85 hover:opacity-100"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0 mt-0.5">
                        {renderTypeIcon(notif.type)}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <h4
                            className={`text-sm leading-snug truncate ${
                              isUnread
                                ? "font-bold text-slate-900 dark:text-white"
                                : "font-medium text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {notif.title}
                          </h4>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                            {formatTimeAgo(notif.createdAt)}
                          </span>
                        </div>

                        <p
                          className={`text-xs leading-relaxed mb-2.5 ${
                            isUnread
                              ? "text-slate-700 dark:text-slate-300"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {notif.message}
                        </p>

                        {/* Action Area: ONLY "Mark as Read" button for unread items.
                            No "Mark as Unread" button.
                            Once marked as read, button is removed. */}
                        <div className="flex items-center justify-between pt-1">
                          {isUnread ? (
                            <button
                              onClick={() => handleMarkAsRead(notif.id)}
                              disabled={isProcessing}
                              className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              {isProcessing ? "Marking..." : "Mark as Read"}
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                              <Check className="w-3 h-3 text-emerald-500" />
                              Read
                            </span>
                          )}

                          {isUnread && (
                            <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0 animate-pulse" />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer note: informs user that history is preserved */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-center text-[11px] text-slate-500 dark:text-slate-400">
            Notifications are preserved in your personal history
          </div>
        </div>
      )}
    </div>
  );
}
