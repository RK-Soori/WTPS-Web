"use client";

import React, { useState, useEffect } from "react";
import { useAuth, UserProfile } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import ThemeToggle from "@/components/ThemeToggle";
import NotificationCenter from "@/components/NotificationCenter";
import {
  ShieldCheck,
  Users,
  UserCheck,
  Clock,
  Search,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  Phone,
  Eye,
  EyeOff,
  X,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  setDoc,
} from "firebase/firestore";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { db, secondaryAuth } from "@/lib/firebase";

export default function AdminPage() {
  const { user, token, logout, loading: authLoading } = useAuth();
  const router = useRouter();

  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRole, setFilterRole] = useState<string>("ALL");
  const [notification, setNotification] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [modalNewPassword, setModalNewPassword] = useState("");
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);
  const [showEditPassInput, setShowEditPassInput] = useState(false);

  // Create User Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createEmail, setCreateEmail] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [createPhone, setCreatePhone] = useState("");
  const [createRole, setCreateRole] = useState("Operator");
  const [showPassword, setShowPassword] = useState(false);
  const [creating, setCreating] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleUpdateUserPassword = async (targetUid: string) => {
    if (!modalNewPassword || modalNewPassword.length < 6) {
      showNotification("Password must be at least 6 characters long.", "error");
      return;
    }
    setIsUpdatingPass(true);
    try {
      // Update password via backend (Firebase Admin SDK) ΓÇö never stored in Firestore
      const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const res = await fetch(`${API_BASE_URL}/users/${targetUid}/password`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ password: modalNewPassword }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || "Backend password update failed.");
      }

      setModalNewPassword("");
      setShowEditPassInput(false);
      showNotification("User password updated successfully in Firebase Auth.");
    } catch (err: any) {
      showNotification(`Failed to update password: ${err.message}`, "error");
    } finally {
      setIsUpdatingPass(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push("/login");
      } else if (user.role !== "Admin") {
        if (user.role === "None" || user.status === "Pending") {
          router.push("/discover");
        } else {
          router.push("/dashboard");
        }
      } else {
        fetchUsers();
      }
    }
  }, [user?.uid, user?.role, user?.status, authLoading, router]);

  const showNotification = (msg: string, type: "success" | "error" = "success") => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchUsers = async () => {
    setLoading(true);
    const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

    // 1. Try Firestore client collection
    try {
      const querySnapshot = await getDocs(collection(db, "users"));
      const fetchedUsers: UserProfile[] = [];
      querySnapshot.forEach((docSnap: any) => {
        fetchedUsers.push(docSnap.data() as UserProfile);
      });

      if (fetchedUsers.length > 0) {
        setUsersList(fetchedUsers);
        setLoading(false);
        return;
      }
    } catch (err: any) {
      console.warn("Firestore users query notice (falling back to backend):", err?.message || err);
    }

    // 2. Fallback to backend Admin API (uses Firebase Admin SDK with full permissions)
    try {
      const res = await fetch(`${API_BASE_URL}/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUsersList(data);
      }
    } catch (apiErr) {
      console.warn("Backend API users lookup notice:", apiErr);
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (targetUid: string, newRole: string) => {
    setUpdatingUid(targetUid);

    const status = newRole === "None" || newRole === "Pending" ? "Pending" : "Approved";
    // When admin assigns a real role, mark user as verified so they can access the system
    const isVerified = newRole !== "None";

    try {
      const userRef = doc(db, "users", targetUid);
      await updateDoc(userRef, {
        role: newRole,
        status,
        isVerified,
        updatedAt: new Date().toISOString(),
      });

      try {
        const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
        await fetch(`${API_BASE_URL}/auth/users/${targetUid}/role`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ role: newRole }),
        });
      } catch (e) {
        console.warn("Backend role update notice:", e);
      }

      setUsersList((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, role: newRole, status, isVerified } : u))
      );

      showNotification(`Role "${newRole}" assigned successfully.`);
    } catch (err: any) {
      showNotification(`Error updating role: ${err.message}`, "error");
    } finally {
      setUpdatingUid(null);
    }
  };

  // ΓöÇΓöÇ Create User (secondary Auth ΓÇô admin stays logged in) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createName || !createEmail || !createPassword) return;
    setCreating(true);
    try {
      // Use secondary auth so the admin account is NOT displaced
      const cred = await createUserWithEmailAndPassword(secondaryAuth, createEmail, createPassword);
      try {
        await updateProfile(cred.user, { displayName: createName });
      } catch (pErr) {
        console.warn("Could not update profile display name on secondary auth:", pErr);
      }

      // Password is managed by Firebase Auth only ΓÇö never written to Firestore
      const newProfile: UserProfile = {
        uid: cred.user.uid,
        email: createEmail,
        name: createName,
        role: createRole,
        status: "Approved",
        phoneNumber: createPhone || "",
        createdAt: new Date().toISOString(),
      };

      // Save approved user directly to Firestore using primary Admin DB session
      await setDoc(doc(db, "users", cred.user.uid), newProfile);

      // Immediately sign out secondary session so it doesn't linger
      await secondaryAuth.signOut();

      setUsersList((prev) => [newProfile, ...prev.filter((u) => u.uid !== newProfile.uid)]);
      setShowCreateModal(false);
      setCreateName(""); setCreateEmail(""); setCreatePassword("");
      setCreatePhone(""); setCreateRole("Operator");
      showNotification(`User "${createName}" created and approved successfully.`);
    } catch (err: any) {
      let msg = err.message || "Failed to create user.";
      if (err.code === "auth/email-already-in-use") {
        msg = "This email address is already registered in the system.";
      } else if (err.code === "auth/weak-password") {
        msg = "Password must be at least 6 characters long.";
      } else if (err.code === "auth/invalid-email") {
        msg = "Please enter a valid email address.";
      }
      showNotification(msg, "error");
    } finally {
      try { await secondaryAuth.signOut(); } catch {}
      setCreating(false);
    }
  };

  // ΓöÇΓöÇ Delete User ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      // Remove from Firestore
      await deleteDoc(doc(db, "users", deleteTarget.uid));

      // Attempt backend deletion (Firebase Auth removal via Admin SDK)
      try {
        const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
        await fetch(`${API_BASE_URL}/users/${deleteTarget.uid}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {}

      setUsersList((prev) => prev.filter((u) => u.uid !== deleteTarget.uid));
      setDeleteTarget(null);
      showNotification(`User "${deleteTarget.name}" deleted.`);
    } catch (err: any) {
      showNotification(`Failed to delete user: ${err.message}`, "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const filteredUsers = usersList.filter((u) => {
    const matchesSearch =
      u.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = filterRole === "ALL" || u.role === filterRole;
    return matchesSearch && matchesRole;
  });

  const rolesOptions = [
    "Operator",
    "Supervisor",
    "Utility Engineer",
    "Consultant",
    "Upper Management",
    "Business Owner",
    "Admin",
    "None",
  ];

  if (authLoading || !user || user.role !== "Admin") {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f19] flex items-center justify-center">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600 dark:text-cyan-400" />
      </div>
    );
  }

  return (
    <div suppressHydrationWarning className="flex h-screen bg-slate-50 dark:bg-[#0b0f19] overflow-hidden text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200">
      <Sidebar
        userRole={user?.role || "Admin"}
        userName={user?.name || "Admin"}
        userEmail={user?.email || ""}
        onLogout={handleLogout}
      />

      <main className="flex-1 overflow-y-auto p-6 md:p-10">

        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">Admin Console</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Manage system access, assign roles, and review security settings.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <NotificationCenter />
            <ThemeToggle variant="button" />
            <button
              onClick={() => setShowCreateModal(true)}
              id="btn-create-user"
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition-all shadow-sm cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Create User
            </button>
          </div>
        </div>

        {/* Banner Notification */}
        {notification && (
          <div className={`mb-6 p-4 rounded-lg flex items-center justify-between text-sm shadow-sm animate-fadeIn border ${
            notification.type === "error"
              ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200"
              : "bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800/60 text-blue-800 dark:text-blue-200"
          }`}>
            <div className="flex items-center gap-2 font-medium">
              <Sparkles className="w-5 h-5 shrink-0" />
              <span>{notification.msg}</span>
            </div>
            <button onClick={() => setNotification(null)} aria-label="Dismiss notification" className="text-current opacity-60 hover:opacity-100 cursor-pointer">✕</button>
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">Total Users</span>
              <Users className="w-5 h-5 text-blue-500 dark:text-blue-400" />
            </div>
            <div className="text-3xl font-bold text-slate-900 dark:text-white mt-3">{usersList.length}</div>
            <div className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">Registered in Firestore</div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">Pending Approval</span>
              <Clock className="w-5 h-5 text-amber-500 dark:text-amber-400" />
            </div>
            <div className="text-3xl font-bold text-amber-600 dark:text-amber-400 mt-3">
              {usersList.filter((u) => u.role === "None" || u.status === "Pending").length}
            </div>
            <div className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">Awaiting Role Assignment</div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">Active Roles</span>
              <UserCheck className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
            </div>
            <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-3">
              {usersList.filter((u) => u.role !== "None" && u.status === "Approved").length}
            </div>
            <div className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">Assigned & Active</div>
          </div>
        </div>

        {/* Users Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              <span>User Management & Access Control</span>
            </h2>

            <div className="flex flex-col sm:flex-row items-center gap-3 w-full xl:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Search user name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <select
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value)}
                className="w-full sm:w-auto px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer font-medium"
              >
                <option value="ALL">All Roles</option>
                <option value="None">Pending (Role: None)</option>
                <option value="Operator">Operator</option>
                <option value="Supervisor">Supervisor</option>
                <option value="Utility Engineer">Utility Engineer</option>
                <option value="Consultant">Consultant</option>
                <option value="Upper Management">Upper Management</option>
                <option value="Business Owner">Business Owner</option>
                <option value="Admin">Admin</option>
              </select>

              <button
                onClick={fetchUsers}
                className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all cursor-pointer hidden sm:block"
                title="Refresh user list"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 uppercase text-xs font-semibold border-b border-slate-200 dark:border-slate-800 tracking-wider">
                <tr>
                  <th className="py-4 px-6">User Details</th>
                  <th className="py-4 px-6">UID</th>
                  <th className="py-4 px-6">Current Status</th>
                  <th className="py-4 px-6">Assigned Role</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="text-center py-12 text-slate-500 dark:text-slate-400">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-blue-500 dark:text-cyan-400" />
                      Loading registered users from Firestore...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-12 text-slate-500 dark:text-slate-400 font-medium">
                      No users match the search criteria.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u, idx) => {
                    const isPending = u.role === "None" || u.status === "Pending";
                    return (
                      <tr key={`${u.uid}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-4 px-6">
                          <div className="font-bold text-slate-900 dark:text-white">{u.name || "User"}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{u.email}</div>
                          {u.phoneNumber && (
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              {u.phoneNumber}
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-6 font-mono text-xs text-slate-500 dark:text-slate-400">
                          {u.uid?.substring(0, 12)}…
                        </td>

                        <td className="py-4 px-6">
                          {isPending ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300 text-xs font-bold">
                              <Clock className="w-3.5 h-3.5" />
                              Pending
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300 text-xs font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Active
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-6">
                          <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold border ${
                            u.role === "Admin"
                              ? "bg-purple-50 border-purple-200 text-purple-700 dark:bg-purple-500/15 dark:border-purple-500/30 dark:text-purple-300"
                              : isPending
                              ? "bg-slate-100 border-slate-200 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
                              : "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-500/15 dark:border-blue-500/30 dark:text-blue-300"
                          }`}>
                            {u.role || "None"}
                          </span>
                        </td>

                        <td className="py-4 px-6 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setSelectedUser(u)}
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg transition-colors flex items-center gap-1 text-xs font-semibold border border-transparent hover:border-blue-200 dark:hover:border-blue-500/30 cursor-pointer"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                              <span className="hidden sm:inline">View</span>
                            </button>

                            <select
                              disabled={updatingUid === u.uid}
                              value={u.role || "None"}
                              onChange={(e) => handleRoleChange(u.uid, e.target.value)}
                              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all cursor-pointer disabled:opacity-50 min-w-[160px]"
                            >
                              <option value="None" disabled>Select Role...</option>
                              {rolesOptions.map((r) => (
                                <option key={r} value={r}>
                                  {r === "None" ? "Pending (Role: None)" : r}
                                </option>
                              ))}
                            </select>

                            {/* Delete Button — Admin Only */}
                            <button
                              onClick={() => setDeleteTarget(u)}
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors border border-transparent hover:border-rose-200 dark:hover:border-rose-500/30 cursor-pointer"
                              title="Delete User"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      </main>

      {/* ── View User Details Modal ──────────────────────────────────────────── */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden animate-slideUp">
            <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">User Profile</h3>
              <button onClick={() => setSelectedUser(null)} aria-label="Close profile modal" className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Full Name</label>
                  <div className="text-sm font-medium text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-100 dark:border-slate-700/60">{selectedUser.name || "N/A"}</div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Email</label>
                  <div className="text-sm font-medium text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-100 dark:border-slate-700/60 break-all">{selectedUser.email}</div>
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Phone</label>
                  <div className="text-sm font-medium text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-100 dark:border-slate-700/60 flex items-center gap-2">
                    <Phone className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                    {selectedUser.phoneNumber || "Not provided"}
                  </div>
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">System UID</label>
                  <div className="text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-100 dark:border-slate-700/60 break-all">{selectedUser.uid}</div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Role</label>
                  <div className="text-sm font-medium text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-100 dark:border-slate-700/60">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-purple-500 dark:text-purple-400" />
                      {selectedUser.role}
                    </span>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Status</label>
                  <div className="text-sm font-medium text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-100 dark:border-slate-700/60">
                    {(selectedUser.role === "None" || selectedUser.status === "Pending") ? (
                      <span className="text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1.5"><Clock className="w-4 h-4"/> Pending</span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4"/> Active</span>
                    )}
                  </div>
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Registration Date</label>
                  <div className="text-sm font-medium text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-100 dark:border-slate-700/60">
                    {selectedUser.createdAt ? new Date(selectedUser.createdAt).toLocaleString() : "Unknown"}
                  </div>
                </div>
                <div className="col-span-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Account Password</label>
                    <button
                      type="button"
                      onClick={() => setShowEditPassInput(!showEditPassInput)}
                      className="text-xs text-blue-600 dark:text-cyan-400 hover:text-blue-700 dark:hover:text-cyan-300 font-semibold underline cursor-pointer"
                    >
                      {showEditPassInput ? "Cancel" : "Reset Password"}
                    </button>
                  </div>

                  {!showEditPassInput && (
                    <div className="text-sm font-medium text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                      <div className="flex items-center justify-between w-full text-xs text-slate-500 dark:text-slate-400">
                        <span>•••••••• (Managed by Firebase Auth — click &quot;Reset Password&quot; to change)</span>
                      </div>
                    </div>
                  )}

                  {showEditPassInput && (
                    <div className="mt-2 space-y-2 bg-blue-50/50 dark:bg-blue-950/30 p-3 rounded-lg border border-blue-100 dark:border-blue-800/50">
                      <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">Assign new password for {selectedUser.name || "user"}:</div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={modalNewPassword}
                          onChange={(e) => setModalNewPassword(e.target.value)}
                          placeholder="Enter new password (min 6 chars)"
                          className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs font-mono text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          type="button"
                          disabled={isUpdatingPass}
                          onClick={() => handleUpdateUserPassword(selectedUser.uid)}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-xs rounded-md shadow-sm transition-all cursor-pointer shrink-0"
                        >
                          {isUpdatingPass ? "Saving..." : "Save Password"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-end">
              <button
                onClick={() => {
                  setSelectedUser(null);
                  setShowEditPassInput(false);
                  setModalNewPassword("");
                }}
                className="px-6 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Create User Modal ────────────────────────────────────────────────── */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md overflow-hidden animate-slideUp">
            <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                Create User Account
              </h3>
              <button onClick={() => setShowCreateModal(false)} aria-label="Close create user modal" className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="e.g. John Smith"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={createEmail}
                  onChange={(e) => setCreateEmail(e.target.value)}
                  placeholder="user@wtps.lk"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Password *</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={createPassword}
                    onChange={(e) => setCreatePassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="w-full px-3 py-2 pr-10 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-2.5 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={createPhone}
                  onChange={(e) => setCreatePhone(e.target.value)}
                  placeholder="+94 77 000 0000"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Assign Role *</label>
                <select
                  value={createRole}
                  onChange={(e) => setCreateRole(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {rolesOptions.filter((r) => r !== "None").map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2 px-4 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {creating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                  {creating ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Delete Confirm Modal ─────────────────────────────────────────────── */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-sm overflow-hidden animate-slideUp p-6">
            <div className="text-center mb-4">
              <div className="w-12 h-12 bg-rose-100 dark:bg-rose-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                <Trash2 className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Delete User Account</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                Are you sure you want to delete <strong className="text-slate-900 dark:text-white">{deleteTarget.name}</strong>? This action cannot be undone.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2 px-4 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteUser}
                disabled={deleting}
                className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {deleting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
