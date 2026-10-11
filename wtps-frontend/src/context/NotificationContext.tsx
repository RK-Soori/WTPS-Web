"use client";

import React, { createContext, useContext, useEffect, useState, useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
} from "firebase/firestore";

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type?: string;
  metadata?: Record<string, any>;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

interface NotificationContextType {
  notifications: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  markAsRead: (id: string) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user, token } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

  // Real-time listener for the current user's notifications in Firestore
  useEffect(() => {
    if (!user?.uid) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      // Query notifications strictly scoped to the logged-in user
      const q = query(
        collection(db, "notifications"),
        where("userId", "==", user.uid)
      );

      const unsubscribe = onSnapshot(
        q,
        (snapshot: any) => {
          const items: NotificationItem[] = [];
          snapshot.forEach((docSnap: any) => {
            items.push({
              id: docSnap.id,
              ...(docSnap.data() as Omit<NotificationItem, "id">),
            });
          });

          // Sort by createdAt descending (newest first)
          items.sort(
            (a, b: any) =>
              new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
          );

          setNotifications(items);
          setLoading(false);
        },
        (error: any) => {
          console.warn("Notifications listener note:", error.message);
          // Fallback to REST API if Firestore rules restrict direct client query
          if (token) {
            fetch(`${API_BASE_URL}/notifications`, {
              headers: { Authorization: `Bearer ${token}` },
            })
              .then((res) => (res.ok ? res.json() : []))
              .then((data) => {
                if (Array.isArray(data)) setNotifications(data);
              })
              .catch(() => {})
              .finally(() => setLoading(false));
          } else {
            setLoading(false);
          }
        }
      );

      return () => unsubscribe();
    } catch (err: any) {
      console.warn("Could not attach notification listener:", err.message);
      setLoading(false);
    }
  }, [user?.uid, token, API_BASE_URL]);

  // Immediately calculate unread notification count
  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.isRead).length;
  }, [notifications]);

  /**
   * Mark a notification as read.
   * - Immediately updates visual appearance and decreases unread count.
   * - Persists isRead: true and readAt in Firebase Firestore.
   * - Preserves the notification in the notification history.
   * - Does NOT send any notification or expose read-receipts to administrators.
   */
  const markAsRead = async (id: string) => {
    const nowIso = new Date().toISOString();

    // 1. Immediate optimistic UI update
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isRead: true, readAt: nowIso } : item
      )
    );

    // 2. Persist in Firebase Firestore
    try {
      const docRef = doc(db, "notifications", id);
      await updateDoc(docRef, {
        isRead: true,
        readAt: nowIso,
      });
    } catch (firestoreErr: any) {
      console.warn("Firestore updateDoc note, falling back to backend API:", firestoreErr.message);
    }

    // 3. Backend API call for backend audit & security enforcement
    if (token) {
      try {
        await fetch(`${API_BASE_URL}/notifications/${id}/read`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });
      } catch (apiErr) {
        // Ignored; local and Firestore state already updated
      }
    }
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        markAsRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications must be used within a NotificationProvider");
  }
  return context;
}
