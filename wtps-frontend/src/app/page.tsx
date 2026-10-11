"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import LoginPage from "./login/page";

export default function RootPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    let currentUser = user;
    if (!currentUser && typeof window !== "undefined") {
      const stored = localStorage.getItem("user");
      if (stored) {
        try {
          currentUser = JSON.parse(stored);
        } catch (e) {
          console.warn("Failed to parse stored user profile", e);
        }
      }
    }

    if (currentUser) {
      if (currentUser.role === "None" || currentUser.status === "Pending") {
        router.replace("/discover");
      } else if (currentUser.role === "Admin") {
        router.replace("/admin");
      } else {
        router.replace("/dashboard");
      }
    }
  }, [user, loading, router]);

  return <LoginPage />;
}
