"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { doc, updateDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import {
  UserCircle,
  Phone,
  Mail,
  ShieldCheck,
  Hash,
  Save,
  CheckCircle2,
  AlertCircle,
  Edit3,
  X,
} from "lucide-react";

export default function ProfilePage() {
  const { user, logout, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push("/login");
      } else {
        setName(user.name || "");
        setPhoneNumber(user.phoneNumber || "");
      }
    }
  }, [user, authLoading, router]);

  const handleCancel = () => {
    if (user) {
      setName(user.name || "");
      setPhoneNumber(user.phoneNumber || "");
    }
    setIsEditing(false);
    setMessage(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    setSaving(true);
    setMessage(null);

    try {
      // 1. Update Firestore
      const userRef = doc(db, "users", user.uid);
      console.log("Updating profile in Firestore with:", { name, phoneNumber });
      await updateDoc(userRef, {
        name,
        phoneNumber,
        updatedAt: new Date().toISOString(),
      });

      // 2. Update Firebase Auth displayName
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: name });
      }

      // 3. Refresh context state
      await refreshUser();

      setMessage({ type: 'success', text: "Profile updated successfully!" });
      setIsEditing(false);
    } catch (err: any) {
      console.error("Error updating profile:", err);
      setMessage({ type: 'error', text: err.message || "Failed to update profile." });
    } finally {
      setSaving(false);
      // Auto-hide success message after 3 seconds
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  // Return null while auth resolves ΓÇö avoids a server/client tree mismatch.
  // The root layout background already covers the flash during mount.
  if (authLoading || !user) return null;

  return (
    <div suppressHydrationWarning className="flex h-screen bg-slate-50 overflow-hidden text-slate-900 font-sans">
      
      {/* Sidebar Component */}
      <Sidebar 
        userRole={user.role}
        userName={user.name}
        userEmail={user.email}
        onLogout={handleLogout}
      />

      {/* Main Content Container */}
      <main className="flex-1 overflow-y-auto p-6 md:p-10">
        
        <div className="max-w-3xl mx-auto">
          <div className="mb-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-100 text-blue-600 rounded-xl">
                <UserCircle className="w-8 h-8" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight">My Profile</h1>
                <p className="text-sm text-slate-500 mt-1">Manage your personal information and account settings.</p>
              </div>
            </div>
            {!isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg text-sm font-semibold transition-all shadow-sm cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Edit Profile
              </button>
            )}
          </div>

          {/* Feedback Message */}
          {message && (
            <div className={`mb-6 p-4 rounded-xl flex items-center gap-3 text-sm font-medium shadow-sm animate-fadeIn ${
              message.type === 'success' 
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' 
                : 'bg-rose-50 border border-rose-200 text-rose-800'
            }`}>
              {message.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-6 sm:p-8">
              
              <form onSubmit={handleSave} className="space-y-8">
                
                {/* Personal Information Section */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-2 mb-4">
                    Personal Information
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Name */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                        Full Name
                      </label>
                      {isEditing ? (
                        <div className="relative">
                          <UserCircle className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
                          <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                          />
                        </div>
                      ) : (
                        <div className="text-sm font-medium text-slate-900 flex items-center gap-2 mt-1">
                          {user.name || "N/A"}
                        </div>
                      )}
                    </div>

                    {/* Phone Number */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                        Phone Number
                      </label>
                      {isEditing ? (
                        <div className="relative">
                          <Phone className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
                          <input
                            type="tel"
                            required
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                          />
                        </div>
                      ) : (
                        <div className="text-sm font-medium text-slate-900 flex items-center gap-2 mt-1">
                          {user.phoneNumber || "Not provided"}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Edit Controls */}
                {isEditing && (
                  <div className="pt-2 flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={saving}
                      className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold rounded-xl transition-all cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-md shadow-blue-600/20 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? (
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      Save Changes
                    </button>
                  </div>
                )}

                {/* System Information Section (Read-Only) */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-2 mb-4">
                    System Information
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Email */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                        Email Address
                      </label>
                      <div className="text-sm font-medium text-slate-700 flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <Mail className="w-4 h-4 text-slate-400" />
                        {user.email}
                      </div>
                    </div>

                    {/* Role */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                        Assigned Role
                      </label>
                      <div className="text-sm font-medium text-slate-700 flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <ShieldCheck className="w-4 h-4 text-purple-500" />
                        {user.role}
                      </div>
                    </div>

                    {/* UID */}
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                        System UID
                      </label>
                      <div className="text-sm font-mono text-slate-500 flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100 break-all">
                        <Hash className="w-4 h-4 text-slate-400 shrink-0" />
                        {user.uid}
                      </div>
                    </div>
                  </div>
                </div>

              </form>
              
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
