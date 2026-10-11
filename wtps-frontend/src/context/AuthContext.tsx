"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  role: string; // 'Admin' | 'Operator' | 'Supervisor' | 'Utility Engineer' | 'Consultant' | 'Upper Management' | 'Business Owner' | 'None'
  status: 'Pending' | 'Approved' | 'Rejected';
  isVerified?: boolean;
  phoneNumber?: string;
  createdAt?: string;
  // rawPassword intentionally removed — passwords are stored only in Firebase Auth
}

interface AuthContextType {
  user: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<UserProfile>;
  register: (name: string, email: string, pass: string, phone: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchUserProfile = async (fbUser: FirebaseUser): Promise<UserProfile> => {
    try {
      // 1. Try Firestore client lookup
      const userRef = doc(db, "users", fbUser.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const data = userSnap.data() as UserProfile;
        return {
          uid: fbUser.uid,
          email: fbUser.email || "",
          name: data.name || fbUser.displayName || fbUser.email?.split("@")[0] || "User",
          role: data.role || "None",
          status: data.status || "Pending",
          isVerified: true,
          phoneNumber: data.phoneNumber,
          createdAt: data.createdAt,
          // rawPassword intentionally omitted — passwords live only in Firebase Auth
        };
      }
    } catch (e) {
      console.warn("Firestore direct lookup notice:", e);
    }

    // 2. Fallback to backend API (read-only, does NOT trigger OTP resend)
    try {
      const idToken = await fbUser.getIdToken();
      const res = await fetch(`${API_BASE_URL}/auth/profile`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        return data;
      }
    } catch (e) {
      console.warn("Backend profile lookup notice:", e);
    }

    // 3. Default fallback for newly registered or dev user
    const defaultProfile: UserProfile = {
      uid: fbUser.uid,
      email: fbUser.email || "",
      name: fbUser.displayName || fbUser.email?.split("@")[0] || "User",
      role: "None",
      status: "Pending",
      isVerified: true,
    };

    return defaultProfile;
  };

  const refreshUser = async () => {
    if (firebaseUser) {
      const profile = await fetchUserProfile(firebaseUser);
      setUser(profile);
      const idToken = await firebaseUser.getIdToken(true);
      setToken(idToken);
      localStorage.setItem("user", JSON.stringify(profile));
      localStorage.setItem("token", idToken);
    }
  };

  useEffect(() => {
    // 1. Initial hydration from localStorage for instant display
    if (typeof window !== "undefined") {
      const storedUser = localStorage.getItem("user");
      const storedToken = localStorage.getItem("token");
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch (e) {
          console.warn("Failed to parse stored user profile", e);
        }
      }
      if (storedToken) {
        setToken(storedToken);
      }
    }

    // 2. Safety timeout: Ensure loading is set to false within 1000ms max
    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 1000);

    // 3. Listen to Firebase Auth state
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      try {
        if (fbUser) {
          setFirebaseUser(fbUser);
          const idToken = await fbUser.getIdToken().catch(() => null);
          if (idToken) setToken(idToken);
          const profile = await fetchUserProfile(fbUser);
          setUser((prev) => {
            if (
              prev &&
              prev.uid === profile.uid &&
              prev.role === profile.role &&
              prev.status === profile.status &&
              prev.name === profile.name &&
              prev.email === profile.email &&
              prev.isVerified === profile.isVerified
            ) {
              return prev;
            }
            return profile;
          });
          if (typeof window !== "undefined") {
            localStorage.setItem("user", JSON.stringify(profile));
            if (idToken) localStorage.setItem("token", idToken);
          }
        } else {
          setFirebaseUser(null);
          setUser(null);
          setToken(null);
          if (typeof window !== "undefined") {
            localStorage.removeItem("user");
            localStorage.removeItem("token");
          }
        }
      } catch (err) {
        console.warn("Auth state change error:", err);
      } finally {
        clearTimeout(safetyTimer);
        setLoading(false);
      }
    });

    return () => {
      clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, []);

  const login = async (email: string, pass: string): Promise<UserProfile> => {
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, pass);
      const fbUser = userCredential.user;
      const idToken = await fbUser.getIdToken();
      setToken(idToken);
      const profile = await fetchUserProfile(fbUser);
      setUser(profile);
      localStorage.setItem("user", JSON.stringify(profile));
      localStorage.setItem("token", idToken);
      return profile;
    } catch (err: any) {
      // Propagate the real Firebase error — do NOT attempt registration on login failure
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const register = async (name: string, email: string, pass: string, phone: string): Promise<UserProfile> => {
    setLoading(true);
    try {
      // 1. Create Firebase Auth user
      let fbUser: FirebaseUser | null = null;
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
        fbUser = userCredential.user;
        await updateProfile(fbUser, { displayName: name });
      } catch (e: any) {
        console.error("Firebase Auth register error:", e);
        throw e; // Propagate real Firebase error codes (e.g. auth/email-already-in-use)
      }

      const uid = fbUser.uid;

      // Initial state is Pending with role: "None", isVerified: true (OTP removed)
      // Password is managed by Firebase Auth only — never written to Firestore
      const newProfile: UserProfile = {
        uid,
        email,
        name,
        role: "None",
        status: "Pending",
        isVerified: true,
        phoneNumber: phone,
        createdAt: new Date().toISOString(),
      };

      // 2. Save profile in Firestore
      try {
        await setDoc(doc(db, "users", uid), newProfile);
      } catch (e) {
        console.warn("Client Firestore write notice:", e);
      }

      // 3. Notify backend to sync user
      try {
        const idToken = await fbUser.getIdToken();
        await fetch(`${API_BASE_URL}/auth/register`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ uid, name, email, password: pass, phoneNumber: phone }),
        });
      } catch (e) {
        console.warn("Backend register notice:", e);
      }

      setUser(newProfile);
      localStorage.setItem("user", JSON.stringify(newProfile));
      return newProfile;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.warn("SignOut notice:", e);
    }
    setFirebaseUser(null);
    setUser(null);
    setToken(null);
    localStorage.removeItem("user");
    localStorage.removeItem("token");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        token,
        loading,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
