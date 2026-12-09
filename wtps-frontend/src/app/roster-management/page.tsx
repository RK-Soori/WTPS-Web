"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import {
  CalendarClock,
  Users,
  UserCheck,
  Clock,
  Search,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Plus,
  Trash2,
  X,
  Eye,
  Filter,
  Check,
  ArrowRight,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  Sun,
  Sunset,
  Moon,
  Briefcase,
  History,
  FileSpreadsheet,
  FileCheck,
  UserPlus,
  HelpCircle,
  Clock4,
} from "lucide-react";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import ThemeToggle from "@/components/ThemeToggle";
import NotificationCenter from "@/components/NotificationCenter";

interface Shift {
  id: string;
  name: string;
  code: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  isOvernight: boolean;
  minOperators: number;
  minSupervisors: number;
  active: boolean;
}

interface StaffMember {
  uid: string;
  name: string;
  email: string;
  role: string;
  employeeId: string;
  phoneNumber?: string;
  status?: string;
}

interface RosterAssignment {
  id: string;
  userId: string;
  userName: string;
  userRole: string;
  employeeId: string;
  shiftId: string;
  shiftName: string;
  shiftCode: string;
  startTime: string;
  endTime: string;
  isOvernight?: boolean;
  workDate: string; // YYYY-MM-DD
  scheduledHours: number;
  assignmentType: "regular" | "replacement" | "additional" | "emergency";
  status: "scheduled" | "on_leave" | "cancelled" | "completed";
  replacesUserId?: string;
  replacesUserName?: string;
  leaveRequestId?: string;
  assignedByName?: string;
  notes?: string;
}

interface LeaveRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterRole: string;
  employeeId: string;
  leaveStartDate: string;
  leaveEndDate: string;
  reason: string;
  status:
    | "pending_supervisor_review"
    | "pending_consultant_approval"
    | "approved"
    | "rejected_by_supervisor"
    | "rejected_by_consultant";
  supervisorId?: string;
  supervisorName?: string;
  supervisorComment?: string;
  consultantId?: string;
  consultantName?: string;
  consultantComment?: string;
  replacementUserId?: string;
  replacementUserName?: string;
  advanceNoticeSatisfied?: boolean;
  daysInAdvance?: number;
  submittedAt: string;
  reviewedAt?: string;
  approvedAt?: string;
  rejectedAt?: string;
}

interface ActiveStaffInfo {
  currentDate: string;
  currentTime: string;
  timezone: string;
  currentShift: Shift | null;
  scheduledStaff: (RosterAssignment & { verifiedOnDuty?: boolean })[];
  totalScheduledToday: number;
  activeOperatorsCount: number;
  activeSupervisorsCount: number;
  activeConsultantsCount: number;
  activeReplacementsCount: number;
}

interface WorkingHoursItem {
  uid: string;
  name: string;
  email: string;
  role: string;
  employeeId: string;
  month: number;
  year: number;
  workingDays: number;
  scheduledHours: number;
  actualWorkedHours: number;
  approvedLeaveDays: number;
  replacementShiftsCount: number;
  additionalShiftsCount: number;
}

export default function RosterManagementPage() {
  const { user, token, logout, loading: authLoading } = useAuth();
  const router = useRouter();
  const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

  // Active Tab: overview | operators | supervisors | consultants | leave-requests | working-hours | shifts | audit
  const [activeTab, setActiveTab] = useState<string>("overview");

  // Date filters
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL"); // ALL | WORKING_TODAY | OFF_TODAY | ON_LEAVE | REPLACEMENT_ELIGIBLE

  // Data states
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [assignments, setAssignments] = useState<RosterAssignment[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [activeStaff, setActiveStaff] = useState<ActiveStaffInfo | null>(null);
  const [workingHours, setWorkingHours] = useState<WorkingHoursItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [notification, setNotification] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  // Modals & Drawers
  const [selectedStaffForCalendar, setSelectedStaffForCalendar] = useState<StaffMember | null>(null);
  const [showAssignModal, setShowAssignModal] = useState<boolean>(false);
  const [assignUserId, setAssignUserId] = useState<string>("");
  const [assignShiftId, setAssignShiftId] = useState<string>("");
  const [assignDate, setAssignDate] = useState<string>(now.toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" }));
  const [assignType, setAssignType] = useState<"regular" | "replacement" | "additional">("regular");
  const [assignNotes, setAssignNotes] = useState<string>("");

  // Leave Request Submission Modal
  const [showSubmitLeaveModal, setShowSubmitLeaveModal] = useState<boolean>(false);
  const [leaveStart, setLeaveStart] = useState<string>("");
  const [leaveEnd, setLeaveEnd] = useState<string>("");
  const [leaveReason, setLeaveReason] = useState<string>("");
  const [leavePreferredRep, setLeavePreferredRep] = useState<string>("");

  // Supervisor Review Modal
  const [reviewingRequest, setReviewingRequest] = useState<LeaveRequest | null>(null);
  const [supDecision, setSupDecision] = useState<"FORWARD_TO_CONSULTANT" | "REJECT">("FORWARD_TO_CONSULTANT");
  const [supReplacementUserId, setSupReplacementUserId] = useState<string>("");
  const [supComment, setSupComment] = useState<string>("");

  // Consultant Approval Modal
  const [approvingRequest, setApprovingRequest] = useState<LeaveRequest | null>(null);
  const [conDecision, setConDecision] = useState<"APPROVE" | "REJECT">("APPROVE");
  const [conComment, setConComment] = useState<string>("");

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 5000);
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // FETCH DATA
  // ─────────────────────────────────────────────────────────────────────────────

  const fetchRosterData = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const headers = { Authorization: `Bearer ${token}` };

      const safeFetch = async (url: string) => {
        try {
          const res = await fetch(url, { headers });
          if (!res.ok) {
            console.warn(`Request to ${url} returned HTTP ${res.status}`);
            return null;
          }
          return await res.json();
        } catch (fetchErr) {
          console.warn(`Failed to fetch ${url}:`, fetchErr);
          return null;
        }
      };

      // Parallel data fetching with resilient endpoint isolation
      const [
        shiftsRes,
        staffRes,
        assignmentsRes,
        leaveRes,
        activeRes,
        hoursRes,
      ] = await Promise.all([
        safeFetch(`${API_BASE_URL}/roster/shifts`),
        safeFetch(`${API_BASE_URL}/roster/staff`),
        safeFetch(
          `${API_BASE_URL}/roster/assignments?month=${selectedMonth}&year=${selectedYear}`,
        ),
        safeFetch(`${API_BASE_URL}/roster/leave-requests`),
        safeFetch(`${API_BASE_URL}/roster/active-staff`),
        safeFetch(
          `${API_BASE_URL}/roster/working-hours?month=${selectedMonth}&year=${selectedYear}`,
        ),
      ]);

      if (Array.isArray(shiftsRes)) setShifts(shiftsRes);
      if (Array.isArray(staffRes)) setStaffList(staffRes);
      if (Array.isArray(assignmentsRes)) setAssignments(assignmentsRes);
      if (Array.isArray(leaveRes)) setLeaveRequests(leaveRes);
      if (activeRes && activeRes.currentShift !== undefined) setActiveStaff(activeRes);
      if (Array.isArray(hoursRes)) setWorkingHours(hoursRes);
    } catch (err: any) {
      console.error("Failed to load roster data:", err);
      showToast("Error connecting to Roster service.", "error");
    } finally {
      setLoading(false);
    }
  }, [API_BASE_URL, token, selectedMonth, selectedYear]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }
    if (token) {
      fetchRosterData();
    }
  }, [user, token, authLoading, router, fetchRosterData]);

  // Fetch audit logs when tab is selected
  useEffect(() => {
    if (activeTab === "audit" && token) {
      fetch(`${API_BASE_URL}/roster/audit-logs`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data)) setAuditLogs(data);
        })
        .catch(() => {});
    }
  }, [activeTab, token, API_BASE_URL]);

  // ─────────────────────────────────────────────────────────────────────────────
  // ROLE PERMISSIONS
  // ─────────────────────────────────────────────────────────────────────────────
  const userRole = user?.role || "Operator";
  const canScheduleOperators = ["Supervisor", "Consultant", "Utility Engineer", "Admin"].includes(userRole);
  const canScheduleSupervisors = ["Consultant", "Utility Engineer", "Admin"].includes(userRole);
  const canScheduleConsultants = ["Utility Engineer", "Admin"].includes(userRole);
  const canReviewLeaves = ["Supervisor", "Utility Engineer", "Admin"].includes(userRole);
  const canFinalizeLeaves = ["Consultant", "Utility Engineer", "Admin"].includes(userRole);

  // ─────────────────────────────────────────────────────────────────────────────
  // ACTIONS: ASSIGNMENT CREATION
  // ─────────────────────────────────────────────────────────────────────────────
  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignUserId || !assignShiftId || !assignDate) {
      showToast("Please fill all required fields.", "error");
      return;
    }

    try {
      setActionLoading(true);
      const res = await fetch(`${API_BASE_URL}/roster/assignments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId: assignUserId,
          shiftId: assignShiftId,
          workDate: assignDate,
          assignmentType: assignType,
          notes: assignNotes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to create assignment");
      }

      showToast("Shift assignment successfully scheduled!");
      setShowAssignModal(false);
      setAssignNotes("");
      fetchRosterData();
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteAssignment = async (assignmentId: string) => {
    if (!confirm("Are you sure you want to delete this shift assignment?")) return;
    try {
      setActionLoading(true);
      const res = await fetch(`${API_BASE_URL}/roster/assignments/${assignmentId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to delete assignment");
      showToast("Assignment removed from roster.");
      fetchRosterData();
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setActionLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // ACTIONS: LEAVE REQUEST SUBMIT & APPROVALS
  // ─────────────────────────────────────────────────────────────────────────────
  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveStart || !leaveEnd || !leaveReason) {
      showToast("Start date, end date, and reason are required.", "error");
      return;
    }

    if (leaveEnd < leaveStart) {
      showToast("End date cannot be earlier than start date.", "error");
      return;
    }

    try {
      setActionLoading(true);
      let success = false;

      // 1. Try primary NestJS backend API
      try {
        const payload: any = {
          leaveStartDate: leaveStart,
          leaveEndDate: leaveEnd,
          reason: leaveReason,
        };
        if (leavePreferredRep && leavePreferredRep.trim()) {
          payload.preferredReplacementUserId = leavePreferredRep.trim();
        }

        const res = await fetch(`${API_BASE_URL}/roster/leave-requests`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (res.ok) {
          success = true;
        } else {
          const errMsg = Array.isArray(data.message)
            ? data.message.join(", ")
            : data.message || data.error || "Failed to submit leave request";

          // If validation duplicate, throw directly to user
          if (res.status === 400) {
            throw new Error(errMsg);
          }
          console.warn("Backend leave API responded with non-200:", errMsg);
          throw new Error(errMsg);
        }
      } catch (backendErr: any) {
        if (backendErr.message && backendErr.message.includes("active leave request")) {
          throw backendErr;
        }

        console.warn("Falling back to direct Firestore submission...", backendErr);
        // 2. Direct Firestore fallback in case backend is offline or restarting
        if (user && db) {
          const docRef = await addDoc(collection(db, "leave_requests"), {
            requesterId: user.uid,
            requesterName: user.name || user.email || "Staff",
            requesterRole: user.role || "Operator",
            employeeId: (user as any).employeeId || `STF-${user.uid.substring(0, 5).toUpperCase()}`,
            leaveStartDate: leaveStart,
            leaveEndDate: leaveEnd,
            reason: leaveReason,
            preferredReplacementUserId: leavePreferredRep || null,
            status: "pending_supervisor_review",
            supervisorId: null,
            supervisorName: null,
            supervisorComment: null,
            consultantId: null,
            consultantName: null,
            consultantComment: null,
            replacementUserId: null,
            replacementUserName: null,
            submittedAt: new Date().toISOString(),
            createdAt: serverTimestamp(),
          });

          await addDoc(collection(db, "approval_history"), {
            leaveRequestId: docRef.id,
            actorId: user.uid,
            actorName: user.name || user.email || "Staff",
            actorRole: user.role || "Operator",
            action: "SUBMITTED",
            comment: leaveReason,
            actionAt: new Date().toISOString(),
          });

          success = true;
        } else {
          throw backendErr;
        }
      }

      if (success) {
        showToast("Leave request submitted! Awaiting Supervisor review.");
        setShowSubmitLeaveModal(false);
        setLeaveStart("");
        setLeaveEnd("");
        setLeaveReason("");
        setLeavePreferredRep("");
        fetchRosterData();
      }
    } catch (err: any) {
      showToast(err.message || "Failed to submit leave request", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSupervisorReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingRequest) return;
    if (supDecision === "FORWARD_TO_CONSULTANT" && !supReplacementUserId) {
      showToast("Please specify a replacement staff member before forwarding.", "error");
      return;
    }

    try {
      setActionLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/roster/leave-requests/${reviewingRequest.id}/review`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            decision: supDecision,
            replacementUserId: supReplacementUserId || undefined,
            supervisorComment: supComment || "Reviewed and replacement designated.",
          }),
        },
      );

      const data = await res.json();
      if (!res.ok) {
        const errMsg = Array.isArray(data.message) ? data.message.join(", ") : data.message || "Failed to process review";
        throw new Error(errMsg);
      }

      showToast(
        supDecision === "FORWARD_TO_CONSULTANT"
          ? "Request forwarded to Consultant for final approval."
          : "Leave request rejected by Supervisor.",
      );
      setReviewingRequest(null);
      setSupComment("");
      setSupReplacementUserId("");
      fetchRosterData();
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleConsultantApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingRequest) return;

    try {
      setActionLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/roster/leave-requests/${approvingRequest.id}/approve`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            decision: conDecision,
            consultantComment: conComment || (conDecision === "APPROVE" ? "Approved by Consultant." : "Rejected by Consultant."),
          }),
        },
      );

      const data = await res.json();
      if (!res.ok) {
        const errMsg = Array.isArray(data.message) ? data.message.join(", ") : data.message || "Approval decision failed";
        throw new Error(errMsg);
      }

      showToast(
        conDecision === "APPROVE"
          ? "Leave request APPROVED! Roster automatically updated with replacement."
          : "Leave request rejected by Consultant.",
      );
      setApprovingRequest(null);
      setConComment("");
      fetchRosterData();
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setActionLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // FILTERED STAFF LISTS
  // ─────────────────────────────────────────────────────────────────────────────
  const todayStr = useMemo(() => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" }), []);

  const staffSectionList = useMemo(() => {
    let targetRole = "";
    if (activeTab === "operators") targetRole = "Operator";
    if (activeTab === "supervisors") targetRole = "Supervisor";
    if (activeTab === "consultants") targetRole = "Consultant";

    let list = staffList.filter((s) => (targetRole ? s.role === targetRole : true));

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.employeeId.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q),
      );
    }

    // Status filter
    if (statusFilter !== "ALL") {
      list = list.filter((s) => {
        const isAssignedToday = assignments.some(
          (a) => a.userId === s.uid && a.workDate === todayStr && a.status === "scheduled",
        );
        const isOnLeaveToday = leaveRequests.some(
          (l) =>
            l.requesterId === s.uid &&
            l.status === "approved" &&
            todayStr >= l.leaveStartDate &&
            todayStr <= l.leaveEndDate,
        );

        if (statusFilter === "WORKING_TODAY") return isAssignedToday;
        if (statusFilter === "OFF_TODAY") return !isAssignedToday && !isOnLeaveToday;
        if (statusFilter === "ON_LEAVE") return isOnLeaveToday;
        if (statusFilter === "REPLACEMENT_ELIGIBLE") return !isAssignedToday && !isOnLeaveToday;
        return true;
      });
    }

    return list;
  }, [staffList, activeTab, searchQuery, statusFilter, assignments, leaveRequests, todayStr]);

  // ─────────────────────────────────────────────────────────────────────────────
  // CALENDAR GENERATOR FOR INDIVIDUAL STAFF
  // ─────────────────────────────────────────────────────────────────────────────
  const staffCalendarDays = useMemo(() => {
    if (!selectedStaffForCalendar) return [];

    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    const firstDayOfWeek = new Date(selectedYear, selectedMonth - 1, 1).getDay(); // 0 is Sun

    const days = [];
    // Padding for first week
    for (let i = 0; i < firstDayOfWeek; i++) {
      days.push({ dayNumber: null, dateStr: null });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dStr = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dayAssignment = assignments.find(
        (a) => a.userId === selectedStaffForCalendar.uid && a.workDate === dStr,
      );
      const dayLeave = leaveRequests.find(
        (l) =>
          l.requesterId === selectedStaffForCalendar.uid &&
          l.status === "approved" &&
          dStr >= l.leaveStartDate &&
          dStr <= l.leaveEndDate,
      );
      days.push({
        dayNumber: d,
        dateStr: dStr,
        assignment: dayAssignment,
        leave: dayLeave,
      });
    }

    return days;
  }, [selectedStaffForCalendar, selectedYear, selectedMonth, assignments, leaveRequests]);

  // Individual staff monthly summary
  const selectedStaffMonthlySummary = useMemo(() => {
    if (!selectedStaffForCalendar) return null;
    const item = workingHours.find((h) => h.uid === selectedStaffForCalendar.uid);
    if (item) return item;

    // Fallback computed
    const userAssignments = assignments.filter(
      (a) => a.userId === selectedStaffForCalendar.uid && a.status === "scheduled",
    );
    const scheduledHours = userAssignments.reduce(
      (sum, a) => sum + (Number(a.scheduledHours) || 8),
      0,
    );
    const leaves = leaveRequests.filter(
      (l) => l.requesterId === selectedStaffForCalendar.uid && l.status === "approved",
    );

    return {
      workingDays: userAssignments.length,
      scheduledHours,
      actualWorkedHours: scheduledHours,
      approvedLeaveDays: leaves.length,
      replacementShiftsCount: userAssignments.filter((a) => a.assignmentType === "replacement").length,
      additionalShiftsCount: userAssignments.filter((a) => a.assignmentType === "additional").length,
    };
  }, [selectedStaffForCalendar, workingHours, assignments, leaveRequests]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  // Shift badge helper
  const renderShiftBadge = (shiftCode: string, name: string) => {
    let bg = "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/30";
    let icon = <Sun className="w-3 h-3 text-blue-600 dark:text-blue-400" />;
    if (shiftCode === "MORN") {
      bg = "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30";
      icon = <Sun className="w-3 h-3 text-amber-600 dark:text-amber-400" />;
    } else if (shiftCode === "EVE") {
      bg = "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/30";
      icon = <Sunset className="w-3 h-3 text-purple-600 dark:text-purple-400" />;
    } else if (shiftCode === "NIGHT") {
      bg = "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30";
      icon = <Moon className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />;
    } else if (shiftCode === "GEN") {
      bg = "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30";
      icon = <Briefcase className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />;
    }
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border ${bg}`}
      >
        {icon}
        <span>{name}</span>
      </span>
    );
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f19] flex items-center justify-center">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600 dark:text-cyan-400" />
      </div>
    );
  }

  return (
    <div suppressHydrationWarning className="flex h-screen bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 overflow-hidden font-sans transition-colors duration-200">
      {/* Sidebar Navigation */}
      <Sidebar
        userRole={userRole}
        userName={user?.name || "WTPS Staff"}
        userEmail={user?.email || ""}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-y-auto">
        {/* Top Header */}
        <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/60 backdrop-blur-md px-4 sm:px-8 py-4 sm:py-5 shrink-0 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-20 transition-colors duration-200">
          <div>
            <div className="flex items-center gap-2">
              <CalendarClock className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Roster Management & Shift Operations
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Industrial shift scheduling, operator/supervisor/consultant rosters, replacement workflows, and working hours telemetry
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Live plant clock */}
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-mono text-cyan-700 dark:text-cyan-300">
              <Clock4 className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 animate-pulse" />
              <span>Plant Time (Asia/Colombo): {activeStaff?.currentTime || "Loading..."}</span>
            </div>

            {/* Notification Center */}
            <NotificationCenter />

            {/* Light / Dark Mode Toggle Button */}
            <ThemeToggle variant="icon" />

            {/* Submit Leave Button */}
            <button
              onClick={() => setShowSubmitLeaveModal(true)}
              className="px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <CalendarClock className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
              <span>Request Leave</span>
            </button>

            {/* Assign Shift Button */}
            {canScheduleOperators && (
              <button
                onClick={() => {
                  setAssignUserId(staffList[0]?.uid || "");
                  setAssignShiftId(shifts[0]?.id || "MORN");
                  setShowAssignModal(true);
                }}
                className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-lg shadow-cyan-900/20 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Assign Shift</span>
              </button>
            )}

            <button
              onClick={fetchRosterData}
              disabled={loading}
              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition cursor-pointer shadow-sm"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </header>

        {/* Notification Toast */}
        {notification && (
          <div
            className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-semibold transition-all ${
              notification.type === "success"
                ? "bg-emerald-500 text-white shadow-emerald-900/30"
                : "bg-rose-500 text-white shadow-rose-900/30"
            }`}
          >
            {notification.type === "success" ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
            <span>{notification.msg}</span>
          </div>
        )}

        <div className="p-4 sm:p-8 space-y-6 flex-1">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
            {/* Card 1: Live Active Shift */}
            <div className="p-5 rounded-2xl bg-white dark:bg-gradient-to-br dark:from-slate-900 dark:to-slate-800/80 border border-slate-200 dark:border-slate-700/60 shadow-sm dark:shadow-lg relative overflow-hidden">
              <div className="flex items-center justify-between text-xs text-cyan-700 dark:text-cyan-400 font-semibold mb-2">
                <span>Active Shift Now</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-ping" />
              </div>
              <div className="text-lg font-bold text-slate-900 dark:text-white truncate">
                {activeStaff?.currentShift?.name || "No Active Shift"}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {activeStaff?.currentShift
                  ? `${activeStaff.currentShift.startTime} - ${activeStaff.currentShift.endTime}`
                  : "—"}
              </p>
              <div className="mt-3 flex items-center gap-2 text-[10px]">
                <span className="px-2 py-0.5 rounded bg-cyan-50 border border-cyan-200 text-cyan-700 dark:bg-cyan-950 dark:border-cyan-800 dark:text-cyan-300 font-medium">
                  {activeStaff?.scheduledStaff?.length || 0} On Duty
                </span>
              </div>
            </div>

            {/* Card 2: Operators on Today */}
            <div className="p-5 rounded-2xl bg-white dark:bg-gradient-to-br dark:from-slate-900 dark:to-slate-800/80 border border-slate-200 dark:border-slate-700/60 shadow-sm dark:shadow-lg">
              <div className="flex items-center justify-between text-xs text-blue-600 dark:text-blue-400 font-semibold mb-2">
                <span>Operators Today</span>
                <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white">
                {assignments.filter((a) => a.workDate === todayStr && a.userRole === "Operator" && a.status === "scheduled").length}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Total active operator assignments
              </p>
            </div>

            {/* Card 3: Supervisors & Consultants */}
            <div className="p-5 rounded-2xl bg-white dark:bg-gradient-to-br dark:from-slate-900 dark:to-slate-800/80 border border-slate-200 dark:border-slate-700/60 shadow-sm dark:shadow-lg">
              <div className="flex items-center justify-between text-xs text-purple-600 dark:text-purple-400 font-semibold mb-2">
                <span>Supervisory Staff</span>
                <Briefcase className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white">
                {assignments.filter((a) => a.workDate === todayStr && (a.userRole === "Supervisor" || a.userRole === "Consultant") && a.status === "scheduled").length}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Supervisors & Consultants scheduled today
              </p>
            </div>

            {/* Card 4: Pending Leave Requests */}
            <div className="p-5 rounded-2xl bg-white dark:bg-gradient-to-br dark:from-slate-900 dark:to-slate-800/80 border border-slate-200 dark:border-slate-700/60 shadow-sm dark:shadow-lg">
              <div className="flex items-center justify-between text-xs text-amber-600 dark:text-amber-400 font-semibold mb-2">
                <span>Pending Approvals</span>
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-300">
                {leaveRequests.filter((r) => r.status.startsWith("pending")).length}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Awaiting Supervisor / Consultant approval
              </p>
            </div>

            {/* Card 5: Scheduled Hours in Month */}
            <div className="p-5 rounded-2xl bg-white dark:bg-gradient-to-br dark:from-slate-900 dark:to-slate-800/80 border border-slate-200 dark:border-slate-700/60 shadow-sm dark:shadow-lg">
              <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400 font-semibold mb-2">
                <span>Hours This Month</span>
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white">
                {workingHours.reduce((s, h) => s + (h.scheduledHours || 0), 0)}h
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Total plant operational scheduled hours
              </p>
            </div>
          </div>

          {/* Navigation Tabs Bar */}
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 flex-wrap gap-4">
            <div className="flex items-center gap-2 overflow-x-auto">
              {[
                { id: "overview", label: "Overview & Active Staff", icon: UserCheck },
                { id: "operators", label: "Operator Section", icon: Users },
                { id: "supervisors", label: "Supervisor Section", icon: Briefcase },
                { id: "consultants", label: "Consultant Section", icon: CalendarClock },
                {
                  id: "leave-requests",
                  label: "Leave & Replacements",
                  icon: Clock,
                  badge: leaveRequests.filter((r) => r.status.startsWith("pending")).length,
                },
                { id: "working-hours", label: "Working Hours Telemetry", icon: FileSpreadsheet },
                { id: "shifts", label: "Shift Config", icon: Sun },
                { id: "audit", label: "Audit Logs", icon: History },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "bg-cyan-50 text-cyan-700 border border-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-500/40 shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 border border-transparent"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white dark:text-slate-900 text-[10px] font-bold">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Month & Year Selectors */}
            <div className="flex items-center gap-2">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                {[
                  "January",
                  "February",
                  "March",
                  "April",
                  "May",
                  "June",
                  "July",
                  "August",
                  "September",
                  "October",
                  "November",
                  "December",
                ].map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                {[2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* TAB CONTENT 1: OVERVIEW & ACTIVE STAFF */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Active Shift Live Feed Card */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <UserCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      <span>Currently On-Duty Personnel (Live Verification)</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Personnel assigned to the current plant shift with check-in verification status
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                    Plant Active
                  </span>
                </div>

                {activeStaff?.scheduledStaff && activeStaff.scheduledStaff.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {activeStaff.scheduledStaff.map((staff) => (
                      <div
                        key={staff.id}
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-sm text-slate-900 dark:text-white">{staff.userName}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                            <span className="font-mono text-cyan-700 dark:text-cyan-400">{staff.employeeId}</span>
                            <span>•</span>
                            <span>{staff.userRole}</span>
                          </div>
                          {staff.assignmentType === "replacement" && (
                            <span className="inline-block mt-1 text-[10px] text-purple-700 bg-purple-50 border-purple-200 dark:text-purple-300 dark:bg-purple-500/20 px-1.5 py-0.5 rounded border dark:border-purple-500/30">
                              Replacement for {staff.replacesUserName || "Staff"}
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          {renderShiftBadge(staff.shiftCode, staff.shiftName)}
                          <div className="mt-1.5">
                            {staff.verifiedOnDuty ? (
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 justify-end">
                                <Check className="w-3 h-3" /> Checked In
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 justify-end">
                                <Clock className="w-3 h-3" /> Scheduled
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-slate-200 dark:border-slate-800">
                    No staff scheduled for the active shift ({activeStaff?.currentShift?.name || "Current"}).
                  </div>
                )}
              </div>

              {/* Today's Full Plant Timeline */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-md">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Clock className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
                      <span>Today&apos;s Shift Allocation ({todayStr})</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Scheduled personnel across Morning, Evening, Night, and General shifts
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {shifts.map((shift) => {
                    const shiftAssignees = assignments.filter(
                      (a) => a.workDate === todayStr && (a.shiftId === shift.id || a.shiftCode === shift.code) && a.status === "scheduled",
                    );
                    const isMinMet =
                      shiftAssignees.filter((a) => a.userRole === "Operator").length >= shift.minOperators;

                    return (
                      <div
                        key={shift.id}
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-bold text-sm text-slate-900 dark:text-white">{shift.name}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {shift.startTime} - {shift.endTime}
                            </div>
                          </div>
                          {renderShiftBadge(shift.code, shift.code)}
                        </div>

                        <div className="text-[11px] flex items-center justify-between text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-700/50 pt-2">
                          <span>Required Staffing:</span>
                          <span
                            className={
                              isMinMet ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-rose-600 dark:text-rose-400 font-semibold"
                            }
                          >
                            {shiftAssignees.length} / {shift.minOperators + shift.minSupervisors} Min
                          </span>
                        </div>

                        <div className="space-y-1.5 pt-1">
                          {shiftAssignees.length > 0 ? (
                            shiftAssignees.map((a) => (
                              <div
                                key={a.id}
                                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/60 text-xs flex items-center justify-between"
                              >
                                <div>
                                  <span className="font-medium text-slate-800 dark:text-slate-200">{a.userName}</span>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 ml-1.5">({a.userRole})</span>
                                </div>
                                {canScheduleOperators && (
                                  <button
                                    onClick={() => handleDeleteAssignment(a.id)}
                                    className="text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                                    title="Remove from shift"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            ))
                          ) : (
                            <div className="text-center py-2 text-[11px] text-slate-500 dark:text-slate-400">
                              No staff scheduled
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT 2, 3, 4: OPERATOR / SUPERVISOR / CONSULTANT SECTIONS */}
          {(activeTab === "operators" || activeTab === "supervisors" || activeTab === "consultants") && (
            <div className="space-y-4">
              {/* Filter & Search Toolbar */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-3 flex-1 min-w-[260px]">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search staff by name, Employee ID, or email..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5" /> Filter:
                  </span>
                  {[
                    { id: "ALL", label: "All Staff" },
                    { id: "WORKING_TODAY", label: "Working Today" },
                    { id: "OFF_TODAY", label: "Off Today" },
                    { id: "ON_LEAVE", label: "On Approved Leave" },
                    { id: "REPLACEMENT_ELIGIBLE", label: "Eligible for Replacement" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setStatusFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                        statusFilter === f.id
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Staff Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {staffSectionList.map((member) => {
                  const todayAssignment = assignments.find(
                    (a) => a.userId === member.uid && a.workDate === todayStr && a.status === "scheduled",
                  );
                  const isOnLeave = leaveRequests.some(
                    (l) =>
                      l.requesterId === member.uid &&
                      l.status === "approved" &&
                      todayStr >= l.leaveStartDate &&
                      todayStr <= l.leaveEndDate,
                  );

                  return (
                    <div
                      key={member.uid}
                      className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-bold text-sm text-slate-900 dark:text-white">{member.name}</h3>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                              <span className="font-mono text-cyan-700 dark:text-cyan-400">{member.employeeId}</span>
                              <span>•</span>
                              <span className="truncate">{member.email}</span>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 shrink-0">
                            {member.role}
                          </span>
                        </div>

                        {/* Status Today */}
                        <div className="mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                          <span className="text-slate-500 dark:text-slate-400">Today&apos;s Shift:</span>
                          {isOnLeave ? (
                            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 border dark:border-rose-500/30 font-medium">
                              On Leave
                            </span>
                          ) : todayAssignment ? (
                            renderShiftBadge(todayAssignment.shiftCode, todayAssignment.shiftName)
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400 font-medium">Off Today</span>
                          )}
                        </div>
                      </div>

                      {/* Card Actions */}
                      <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <button
                          onClick={() => setSelectedStaffForCalendar(member)}
                          className="text-xs text-cyan-700 dark:text-cyan-400 hover:text-cyan-600 dark:hover:text-cyan-300 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Monthly Roster</span>
                        </button>

                        {canScheduleOperators && (
                          <button
                            onClick={() => {
                              setAssignUserId(member.uid);
                              setAssignShiftId(shifts[0]?.id || "MORN");
                              setShowAssignModal(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                            <span>Schedule</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {staffSectionList.length === 0 && (
                  <div className="col-span-full py-12 text-center text-slate-500 dark:text-slate-400 text-xs bg-white dark:bg-slate-900/40 rounded-2xl border border-slate-200 dark:border-slate-800">
                    No staff members match the selected search or filter criteria.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB CONTENT 5: LEAVE REQUESTS & APPROVAL WORKFLOW */}
          {activeTab === "leave-requests" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                    <span>Leave Approval Workflow</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Stage machine: Operator Submission → Supervisor Review & Replacement Nomination → Consultant Final Approval
                  </p>
                </div>
                <button
                  onClick={() => setShowSubmitLeaveModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Submit Leave Request</span>
                </button>
              </div>

              {/* Requests Table */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto shadow-sm dark:shadow-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Requester</th>
                      <th className="py-3 px-4">Leave Dates</th>
                      <th className="py-3 px-4">Reason</th>
                      <th className="py-3 px-4">Nominated Replacement</th>
                      <th className="py-3 px-4">Status & Stage</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {leaveRequests.map((req) => {
                      const isPendingSup = req.status === "pending_supervisor_review";
                      const isPendingCon = req.status === "pending_consultant_approval";
                      const isApproved = req.status === "approved";

                      return (
                        <tr key={req.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900 dark:text-white">{req.requesterName}</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {req.employeeId} • {req.requesterRole}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-cyan-700 dark:text-cyan-300">
                            {req.leaveStartDate} → {req.leaveEndDate}
                          </td>
                          <td className="py-3.5 px-4 max-w-xs text-slate-700 dark:text-slate-300 truncate">
                            {req.reason}
                          </td>
                          <td className="py-3.5 px-4">
                            {req.replacementUserName ? (
                              <span className="text-purple-700 bg-purple-50 border-purple-200 dark:text-purple-300 dark:bg-purple-500/10 px-2 py-0.5 rounded border dark:border-purple-500/30 text-[11px]">
                                {req.replacementUserName}
                              </span>
                            ) : (
                              <span className="text-slate-500 dark:text-slate-400 italic">None proposed</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            {isPendingSup && (
                              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 border dark:border-amber-500/30 text-[11px] font-medium">
                                Awaiting Supervisor
                              </span>
                            )}
                            {isPendingCon && (
                              <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:text-blue-300 border dark:border-blue-500/30 text-[11px] font-medium">
                                Awaiting Consultant
                              </span>
                            )}
                            {isApproved && (
                              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 border dark:border-emerald-500/30 text-[11px] font-medium">
                                Approved & Roster Updated
                              </span>
                            )}
                            {req.status.startsWith("rejected") && (
                              <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 border dark:border-rose-500/30 text-[11px] font-medium">
                                Rejected
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2">
                            {isPendingSup && canReviewLeaves && (
                              <button
                                onClick={() => {
                                  setReviewingRequest(req);
                                  setSupReplacementUserId(staffList.find((s) => s.role === req.requesterRole && s.uid !== req.requesterId)?.uid || "");
                                }}
                                className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium text-[11px] transition cursor-pointer"
                              >
                                Supervisor Review
                              </button>
                            )}

                            {isPendingCon && canFinalizeLeaves && (
                              <button
                                onClick={() => setApprovingRequest(req)}
                                className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium text-[11px] transition cursor-pointer"
                              >
                                Consultant Decision
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}

                    {leaveRequests.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                          No leave requests recorded.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB CONTENT 6: WORKING HOURS & REPORTS */}
          {activeTab === "working-hours" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <span>Working Hours & Shift Telemetry</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Monthly scheduled hours, verified attendances, approved leaves, and replacement shift counts
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto shadow-sm dark:shadow-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Working Days</th>
                      <th className="py-3 px-4">Scheduled Hours</th>
                      <th className="py-3 px-4">Approved Leaves</th>
                      <th className="py-3 px-4">Replacements Worked</th>
                      <th className="py-3 px-4">Extra Shifts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {workingHours.map((wh) => (
                      <tr key={wh.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          <div>{wh.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{wh.employeeId}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{wh.role}</td>
                        <td className="py-3 px-4 font-mono text-cyan-700 dark:text-cyan-300">{wh.workingDays} days</td>
                        <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">{wh.scheduledHours} hrs</td>
                        <td className="py-3 px-4 text-rose-600 dark:text-rose-400">{wh.approvedLeaveDays} days</td>
                        <td className="py-3 px-4 text-purple-700 dark:text-purple-300">{wh.replacementShiftsCount}</td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{wh.additionalShiftsCount}</td>
                      </tr>
                    ))}
                    {workingHours.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                          No working hours telemetry recorded for this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB CONTENT 7: SHIFT DEFINITIONS */}
          {activeTab === "shifts" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sun className="w-5 h-5 text-amber-500 dark:text-amber-400" />
                  <span>Standard Shift Configurations</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Plant operational shift boundaries, breaks, and mandatory minimum staffing levels
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {shifts.map((shift) => (
                  <div
                    key={shift.id}
                    className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white">{shift.name}</h3>
                      {renderShiftBadge(shift.code, shift.code)}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-mono space-y-1">
                      <div>Timing: {shift.startTime} - {shift.endTime}</div>
                      <div>Break: {shift.breakMinutes} mins</div>
                      <div>Overnight: {shift.isOvernight ? "Yes" : "No"}</div>
                    </div>
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                      <span>Min Operators:</span>
                      <span className="font-bold text-cyan-700 dark:text-cyan-400">{shift.minOperators}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                      <span>Min Supervisors:</span>
                      <span className="font-bold text-purple-700 dark:text-purple-400">{shift.minSupervisors}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB CONTENT 8: AUDIT TRAIL */}
          {activeTab === "audit" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <History className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
                  <span>Immutable Roster Audit Log</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Complete traceability of every scheduling action, leave review, approval, and modification
                </p>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto shadow-sm dark:shadow-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Timestamp</th>
                      <th className="py-3 px-4">Action</th>
                      <th className="py-3 px-4">Actor</th>
                      <th className="py-3 px-4">Target Entity</th>
                      <th className="py-3 px-4">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                    {auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-bold text-cyan-700 dark:text-cyan-300">{log.action}</td>
                        <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                          {log.actorName} ({log.actorRole})
                        </td>
                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400">{log.targetCollection}</td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-sm truncate">
                          {JSON.stringify(log.details)}
                        </td>
                      </tr>
                    ))}
                    {auditLogs.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                          No audit logs recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* MODAL 1: INDIVIDUAL STAFF CALENDAR DRILL-DOWN */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {selectedStaffForCalendar && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>{selectedStaffForCalendar.name}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:text-blue-300 border dark:border-blue-500/30">
                    {selectedStaffForCalendar.role}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Staff ID: {selectedStaffForCalendar.employeeId} • Monthly Roster for {selectedMonth}/{selectedYear}
                </p>
              </div>
              <button
                onClick={() => setSelectedStaffForCalendar(null)}
                aria-label="Close calendar modal"
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Monthly Telemetry Cards */}
            {selectedStaffMonthlySummary && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
                  <div className="text-slate-500 dark:text-slate-400 text-[11px]">Working Days</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                    {selectedStaffMonthlySummary.workingDays} days
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
                  <div className="text-slate-500 dark:text-slate-400 text-[11px]">Scheduled Hours</div>
                  <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                    {selectedStaffMonthlySummary.scheduledHours} hrs
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
                  <div className="text-slate-500 dark:text-slate-400 text-[11px]">Approved Leaves</div>
                  <div className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-1">
                    {selectedStaffMonthlySummary.approvedLeaveDays} days
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
                  <div className="text-slate-500 dark:text-slate-400 text-[11px]">Replacement Shifts</div>
                  <div className="text-lg font-bold text-purple-700 dark:text-purple-300 mt-1">
                    {selectedStaffMonthlySummary.replacementShiftsCount} shifts
                  </div>
                </div>
              </div>
            )}

            {/* Calendar Grid */}
            <div className="space-y-2 overflow-x-auto">
              <div className="min-w-[600px] space-y-2">
                <div className="grid grid-cols-7 gap-2 text-center text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                    <div key={d} className="py-1">
                      {d}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-2">
                  {staffCalendarDays.map((item, idx) => {
                    if (!item.dayNumber) {
                      return (
                        <div
                          key={`pad-${idx}`}
                          className="h-24 rounded-xl bg-slate-100/60 dark:bg-slate-950/20 border border-slate-200/70 dark:border-slate-900/40"
                        />
                      );
                    }

                    const isToday = item.dateStr === todayStr;

                    return (
                      <div
                        key={item.dateStr}
                        className={`h-24 rounded-xl p-2 border flex flex-col justify-between text-xs transition ${
                          isToday
                            ? "bg-cyan-50 dark:bg-cyan-950/30 border-cyan-400 dark:border-cyan-500/50"
                            : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800"
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className={isToday ? "text-cyan-700 dark:text-cyan-400 font-bold" : "text-slate-600 dark:text-slate-400"}>
                            {item.dayNumber}
                          </span>
                          {isToday && (
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400" />
                          )}
                        </div>

                        <div className="mt-1">
                          {item.leave ? (
                            <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 border dark:border-rose-500/30 text-[10px] font-semibold block truncate">
                              Leave
                            </span>
                          ) : item.assignment ? (
                            <div className="space-y-1">
                              {renderShiftBadge(item.assignment.shiftCode, item.assignment.shiftName)}
                              {item.assignment.assignmentType === "replacement" && (
                                <span className="text-[9px] text-purple-700 dark:text-purple-300 block truncate">
                                  Rep: {item.assignment.replacesUserName || "Staff"}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500 text-[10px]">Off</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* MODAL 2: ASSIGN SHIFT */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>Assign Shift to Staff</span>
              </h2>
              <button
                onClick={() => setShowAssignModal(false)}
                aria-label="Close assign shift modal"
                className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Select Staff Member</label>
                <select
                  value={assignUserId}
                  onChange={(e) => setAssignUserId(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  {staffList.map((s) => (
                    <option key={s.uid} value={s.uid}>
                      {s.name} ({s.role} - {s.employeeId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Shift Type</label>
                <select
                  value={assignShiftId}
                  onChange={(e) => setAssignShiftId(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  {shifts.map((sh) => (
                    <option key={sh.id} value={sh.id}>
                      {sh.name} ({sh.startTime} - {sh.endTime})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Work Date (Asia/Colombo)</label>
                <input
                  type="date"
                  value={assignDate}
                  onChange={(e) => setAssignDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Assignment Type</label>
                <select
                  value={assignType}
                  onChange={(e) => setAssignType(e.target.value as any)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 cursor-pointer"
                >
                  <option value="regular">Regular Scheduled Shift</option>
                  <option value="replacement">Replacement Shift</option>
                  <option value="additional">Additional / Overtime Shift</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Notes / Directives</label>
                <input
                  type="text"
                  placeholder="Optional operational remarks..."
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold cursor-pointer"
                >
                  {actionLoading ? "Scheduling..." : "Save Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* MODAL 3: SUBMIT LEAVE REQUEST */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {showSubmitLeaveModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                <span>Submit Leave Application</span>
              </h2>
              <button
                onClick={() => setShowSubmitLeaveModal(false)}
                aria-label="Close submit leave modal"
                className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitLeave} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Leave Start Date</label>
                  <input
                    type="date"
                    value={leaveStart}
                    onChange={(e) => setLeaveStart(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Leave End Date</label>
                  <input
                    type="date"
                    value={leaveEnd}
                    onChange={(e) => setLeaveEnd(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Reason for Leave</label>
                <textarea
                  rows={3}
                  placeholder="Detail reason for absence..."
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">
                  Preferred Replacement Staff (Optional)
                </label>
                <select
                  value={leavePreferredRep}
                  onChange={(e) => setLeavePreferredRep(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="">-- No preference (Supervisor will designate) --</option>
                  {staffList
                    .filter((s) => s.uid !== user?.uid)
                    .map((s) => (
                      <option key={s.uid} value={s.uid}>
                        {s.name} ({s.role})
                      </option>
                    ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSubmitLeaveModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold cursor-pointer"
                >
                  {actionLoading ? "Submitting..." : "Submit to Supervisor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* MODAL 4: SUPERVISOR REVIEW & REPLACEMENT DESIGNATION */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {reviewingRequest && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                <span>Supervisor Review & Replacement Nomination</span>
              </h2>
              <button
                onClick={() => setReviewingRequest(null)}
                aria-label="Close supervisor review modal"
                className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs space-y-1">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Requester:</span>{" "}
                <span className="font-semibold text-slate-900 dark:text-white">{reviewingRequest.requesterName}</span> (
                {reviewingRequest.requesterRole})
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Requested Dates:</span>{" "}
                <span className="font-mono text-cyan-700 dark:text-cyan-300">
                  {reviewingRequest.leaveStartDate} → {reviewingRequest.leaveEndDate}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Reason:</span>{" "}
                <span className="text-slate-700 dark:text-slate-200">{reviewingRequest.reason}</span>
              </div>
            </div>

            <form onSubmit={handleSupervisorReview} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Supervisor Decision</label>
                <select
                  value={supDecision}
                  onChange={(e) => setSupDecision(e.target.value as any)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="FORWARD_TO_CONSULTANT">
                    Nominate Replacement & Forward to Consultant
                  </option>
                  <option value="REJECT">Reject Leave Request</option>
                </select>
              </div>

              {supDecision === "FORWARD_TO_CONSULTANT" && (
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">
                    Designate Eligible Replacement Staff
                  </label>
                  <select
                    value={supReplacementUserId}
                    onChange={(e) => setSupReplacementUserId(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    <option value="">-- Select replacement candidate --</option>
                    {staffList
                      .filter(
                        (s) =>
                          s.role === reviewingRequest.requesterRole &&
                          s.uid !== reviewingRequest.requesterId,
                      )
                      .map((s) => (
                        <option key={s.uid} value={s.uid}>
                          {s.name} ({s.employeeId})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Supervisor Comments</label>
                <textarea
                  rows={2}
                  placeholder="Review comments or rationale..."
                  value={supComment}
                  onChange={(e) => setSupComment(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewingRequest(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold cursor-pointer"
                >
                  {actionLoading ? "Processing..." : "Submit Review"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {/* MODAL 5: CONSULTANT FINAL APPROVAL */}
      {/* ─────────────────────────────────────────────────────────────────────────── */}
      {approvingRequest && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Consultant Final Authorization</span>
              </h2>
              <button
                onClick={() => setApprovingRequest(null)}
                aria-label="Close consultant authorization modal"
                className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs space-y-1">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Requester:</span>{" "}
                <span className="font-semibold text-slate-900 dark:text-white">{approvingRequest.requesterName}</span> (
                {approvingRequest.requesterRole})
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Leave Period:</span>{" "}
                <span className="font-mono text-cyan-700 dark:text-cyan-300">
                  {approvingRequest.leaveStartDate} → {approvingRequest.leaveEndDate}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Designated Replacement:</span>{" "}
                <span className="font-semibold text-purple-700 dark:text-purple-300">
                  {approvingRequest.replacementUserName || "None"}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Supervisor Remarks:</span>{" "}
                <span className="text-slate-700 dark:text-slate-200">{approvingRequest.supervisorComment || "N/A"}</span>
              </div>
            </div>

            <form onSubmit={handleConsultantApproval} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Final Decision</label>
                <select
                  value={conDecision}
                  onChange={(e) => setConDecision(e.target.value as any)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="APPROVE">Approve & Execute Roster Replacement</option>
                  <option value="REJECT">Reject Leave Request</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Consultant Directive / Note</label>
                <textarea
                  rows={2}
                  placeholder="Official approval remarks..."
                  value={conComment}
                  onChange={(e) => setConComment(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApprovingRequest(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                >
                  {actionLoading ? "Executing..." : "Commit Decision"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
