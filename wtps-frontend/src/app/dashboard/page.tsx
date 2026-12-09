"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import CodChart from "@/components/CodChart";
import Sidebar from "@/components/Sidebar";
import ImageUploader from "@/components/ImageUploader";
import WastewaterReport from "@/components/WastewaterReport";
import InventoryTab from "@/components/InventoryTab";
import ThemeToggle from "@/components/ThemeToggle";
import NotificationCenter from "@/components/NotificationCenter";
import {
  Droplets,
  Plus,
  TrendingUp,
  CheckCircle2,
  Download,
  Building,
  Activity,
  Lock,
  ShieldCheck,
  Pencil,
  Trash2,
  X,
  Eye,
  RefreshCw,
  AlertTriangle,
  Maximize2,
} from "lucide-react";
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function OperationalDashboard() {
  const { user, token, logout, loading: authLoading } = useAuth();
  const router = useRouter();

  const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [showReportModal, setShowReportModal] = useState(false);

  // Collections real-time state
  const [operatorLogs, setOperatorLogs] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [auditLog, setAuditLog] = useState<any[]>([]);
  const [complianceRecords, setComplianceRecords] = useState<any[]>([]);
  const [consultantLogs, setConsultantLogs] = useState<any[]>([]);
  const [maintenanceLogs, setMaintenanceLogs] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reportDate, setReportDate] = useState("");

  // Set report date client-side only to avoid SSR hydration mismatch
  useEffect(() => { setReportDate(new Date().toLocaleString()); }, []);

  // Mark as mounted so auth-dependent UI only renders client-side
  useEffect(() => { setMounted(true); }, []);

  // Operator log form
  const [opInfluent, setOpInfluent] = useState("");
  const [opEffluent, setOpEffluent] = useState("");
  const [opPh, setOpPh] = useState("");
  const [opInfluentCod, setOpInfluentCod] = useState("");
  const [opCod, setOpCod] = useState("");
  const [opBod, setOpBod] = useState("");
  const [opTss, setOpTss] = useState("");
  const [opRemarks, setOpRemarks] = useState("");
  const [opPhoto, setOpPhoto] = useState<string | null>(null);
  const [opValidationError, setOpValidationError] = useState<string | null>(null);

  // Inventory form
  const [invName, setInvName] = useState("");
  const [invCategory, setInvCategory] = useState("Chemical");
  const [invQty, setInvQty] = useState("");
  const [invUnit, setInvUnit] = useState("kg");
  const [invThreshold, setInvThreshold] = useState("");

  // Compliance form
  const [compParam, setCompParam] = useState("pH");
  const [compVal, setCompVal] = useState("");
  const [compLimit, setCompLimit] = useState("8.5");
  const [compUnit, setCompUnit] = useState("mg/L");

  // Consultant log form
  const [consTopic, setConsTopic] = useState("");
  const [consObs, setConsObs] = useState("");
  const [consRec, setConsRec] = useState("");

  // Maintenance form
  const [maintEquip, setMaintEquip] = useState("");
  const [maintType, setMaintType] = useState("Preventive");
  const [maintDesc, setMaintDesc] = useState("");
  const [maintCost, setMaintCost] = useState("");

  // Edit modal
  const [editTarget, setEditTarget] = useState<{ collection: string; record: any } | null>(null);
  const [editData, setEditData] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);

  // Photo lightbox
  const [viewPhoto, setViewPhoto] = useState<string | null>(null);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<{ collection: string; id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // ΓöÇΓöÇ Role Permissions ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  const role = user?.role || "None";
  const isAdmin = role === "Admin";
  const isReadOnly = role === "Upper Management" || role === "Business Owner";
  const canEditOperatorLog = !isReadOnly && (isAdmin || role === "Operator" || role === "Supervisor" || role === "Consultant");
  const canEditInventory = !isReadOnly && (isAdmin || role === "Supervisor" || role === "Utility Engineer");
  const canEditCompliance = !isReadOnly && (isAdmin || role === "Supervisor" || role === "Utility Engineer" || role === "Consultant");
  const canAccessConsultantLog = role !== "Operator";
  const canEditConsultantLog = !isReadOnly && (isAdmin || role === "Consultant");
  const canEditMaintenance = !isReadOnly && (isAdmin || role === "Operator" || role === "Supervisor" || role === "Utility Engineer");

  // ΓöÇΓöÇ Close lightbox on Escape key ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape") setViewPhoto(null); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  // ΓöÇΓöÇ Auth Guard ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push("/login");
      } else if (user.role === "None" || user.status === "Pending") {
        router.push("/discover");
      }
    }
  }, [user, authLoading, router]);

  // ΓöÇΓöÇ Real-Time Firestore onSnapshot Listeners ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  useEffect(() => {
    if (!user?.uid || user.role === "None" || user.status === "Pending") return;

    setLoadingData(true);

    let active = true;
    const unsubs: (() => void)[] = [];

    const attach = (colName: string, setter: (d: any[]) => void) => {
      const sortField = colName === "inventory" ? "lastUpdated" : "timestamp";
      try {
        const q = query(collection(db, colName), orderBy(sortField, "desc"));
        const unsub = onSnapshot(
          q,
          (snap: any) => {
            if (!active) return;
            const docs = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
            const uniqueDocs = Array.from(new Map(docs.map((item: any) => [item.id, item])).values());
            setter(uniqueDocs);
            setLoadingData(false);
          },
          (err: any) => {
            if (!active) return;
            console.warn(`onSnapshot notice on ${colName}:`, err);
            setter([]);
            setLoadingData(false);
          }
        );
        unsubs.push(unsub);
      } catch (e) {
        if (!active) return;
        setter([]);
        setLoadingData(false);
      }
    };

    attach("operator_logs", setOperatorLogs);
    attach("inventory", setInventoryItems);
    attach("compliance_records", setComplianceRecords);
    attach("consultant_logs", setConsultantLogs);
    attach("maintenance_logs", setMaintenanceLogs);

    // Audit log (inventory_audit collection)
    try {
      const auditQ = query(collection(db, "inventory_audit"), orderBy("timestamp", "desc"));
      const unsub = onSnapshot(
        auditQ,
        (snap: any) => {
          if (!active) return;
          const docs = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
          const uniqueDocs = Array.from(new Map(docs.map((item: any) => [item.id, item])).values());
          setAuditLog(uniqueDocs);
        },
        () => {
          if (!active) return;
          setAuditLog([]);
        }
      );
      unsubs.push(unsub);
    } catch {
      if (active) setAuditLog([]);
    }

    return () => {
      active = false;
      unsubs.forEach((u) => {
        try {
          u();
        } catch {
          // ignore cleanup errors during unmount
        }
      });
    };
  }, [user?.uid, user?.role, user?.status]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const triggerSuccess = (msg: string) => {
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(null), 3500);
  };
  const triggerError = (msg: string) => {
    setActionError(msg);
    setTimeout(() => setActionError(null), 4000);
  };

  // ΓöÇΓöÇ Scientific Validations ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  const validateOperatorLog = (): string | null => {
    const ph = Number(opPh);
    const cod = Number(opCod);
    const bod = Number(opBod);
    const influent = Number(opInfluent);
    const effluent = Number(opEffluent);

    if (ph < 0 || ph > 14) return "pH must be between 0.0 and 14.0";
    if (bod > cod) return `BOD (${bod} mg/L) cannot exceed COD (${cod} mg/L)`;
    if (effluent > influent) return `Effluent flow (${effluent}) cannot exceed Influent flow (${influent} m┬│/h)`;
    if (!opPhoto) return "Shift inspection photo is mandatory. Please capture or upload a photo.";
    return null;
  };

  const codRemovalEfficiency = (): string => {
    const infCod = Number(opInfluentCod);
    const effCod = Number(opCod);
    if (!infCod || infCod <= 0 || isNaN(effCod)) return "—";
    const val = (((infCod - effCod) / infCod) * 100).toFixed(1);
    return `${val}%`;
  };

  // ── Firestore Write Helpers ──────────────────────────────────────────────────
  const firestoreAdd = async (colName: string, data: Record<string, any>): Promise<{ success: boolean; error?: string; docId?: string }> => {
    // 1. Try client Firestore write
    try {
      const docRef = await addDoc(collection(db, colName), {
        ...data,
        timestamp: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
      return { success: true, docId: docRef.id };
    } catch (err: any) {
      console.warn(`Firestore client write notice on ${colName} (using backend fallback):`, err?.message || err);
    }

    // 2. Fallback to NestJS backend API with Admin SDK privileges
    try {
      const endpointMap: Record<string, string> = {
        operator_logs: "operator-log",
        inventory: "inventory",
        compliance_records: "compliance",
        consultant_logs: "consultant-log",
        maintenance_logs: "maintenance",
      };
      const ep = endpointMap[colName];
      if (ep) {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;
        const res = await fetch(`${API_BASE_URL}/${ep}`, {
          method: "POST",
          headers,
          body: JSON.stringify(data),
        });
        if (res.ok) {
          const resData = await res.json().catch(() => ({}));
          return { success: true, docId: resData.id || `be-${Date.now()}` };
        }
      }
    } catch (backErr: any) {
      console.warn("Backend API write fallback notice:", backErr);
    }

    return { success: false, error: `Failed to save record to ${colName}.` };
  };

  // ── Form Handlers ────────────────────────────────────────────────────────────
  const handleAddOperatorLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setOpValidationError(null);
    const err = validateOperatorLog();
    if (err) { setOpValidationError(err); return; }

    const influent = Number(opInfluent);
    const effCod = Number(opCod);
    const infCod = Number(opInfluentCod) || 0;
    const bodVal = Number(opBod);
    const removalEff = infCod > 0 ? Number((((infCod - effCod) / infCod) * 100).toFixed(1)) : null;

    const newLog = {
      influentFlowRate: influent,
      effluentFlowRate: Number(opEffluent),
      phLevel: Number(opPh),
      ...(infCod > 0 ? { influentCod: infCod } : {}),
      codLevel: effCod,
      bodLevel: bodVal,
      tssLevel: Number(opTss),
      ...(removalEff !== null ? { codRemovalEfficiency: removalEff } : {}),
      remarks: opRemarks || "Shift entry",
      operatorUid: user?.uid || "",
      operatorName: user?.name || "Operator",
      proofUrl: opPhoto || "",
      photoProof: opPhoto,
    };

    const res = await firestoreAdd("operator_logs", newLog);
    if (!res.success) {
      triggerError(res.error || "Failed to save operator log.");
      return;
    }

    setOpRemarks("");
    setOpPhoto(null);
    triggerSuccess("Operator shift log recorded successfully.");
  };

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invName) return;
    const qty = Number(invQty);
    const thresh = Number(invThreshold);
    const newItem = {
      itemName: invName,
      category: invCategory,
      quantity: qty,
      unit: invUnit,
      minThreshold: thresh,
      status: qty <= thresh ? "Low Stock" : "In Stock",
      lastUpdated: new Date().toISOString(),
    };

    const res = await firestoreAdd("inventory", newItem);
    const invId = res.docId || Date.now().toString();

    setInventoryItems((prev) => [
      { id: invId, ...newItem },
      ...prev.filter((item) => item.id !== invId),
    ]);

    setInvName("");
    triggerSuccess("Inventory item added.");
  };

  const handleAddCompliance = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(compVal);
    const limit = Number(compLimit);
    const isPh = compParam.toLowerCase().includes("ph");
    const status = isPh
      ? val < 6.0 || val > 8.5
        ? "Violation"
        : val < 6.5 || val > 8.0
          ? "Warning"
          : "Compliant"
      : val > limit
        ? "Violation"
        : val > limit * 0.85
          ? "Warning"
          : "Compliant";
    const unit = isPh ? "pH" : compParam.toLowerCase().includes("flow") ? "m³/h" : compUnit || "mg/L";
    const newRec = {
      parameterName: compParam,
      measuredValue: val,
      permissibleLimit: limit,
      unit,
      status,
      recordedBy: user?.name || "User",
    };

    const res = await firestoreAdd("compliance_records", newRec);
    if (!res.success) {
      triggerError(res.error || "Failed to save compliance record.");
      return;
    }

    triggerSuccess("Compliance parameter recorded.");
  };

  const handleAddConsultantLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consTopic || !consObs) return;
    const newLog = {
      topic: consTopic,
      observation: consObs,
      recommendations: consRec,
      consultantName: user?.name || "Consultant",
    };

    const res = await firestoreAdd("consultant_logs", newLog);
    if (!res.success) {
      triggerError(res.error || "Failed to save consultant log.");
      return;
    }

    setConsTopic(""); setConsObs(""); setConsRec("");
    triggerSuccess("Consultant audit log created.");
  };

  const handleAddMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!maintEquip) return;
    const newLog = {
      equipmentName: maintEquip,
      maintenanceType: maintType,
      description: maintDesc,
      technicianName: user?.name || "Technician",
      status: "Completed",
      cost: Number(maintCost) || 0,
    };

    const res = await firestoreAdd("maintenance_logs", newLog);
    if (!res.success) {
      triggerError(res.error || "Failed to save maintenance log.");
      return;
    }

    setMaintEquip(""); setMaintDesc(""); setMaintCost("");
    triggerSuccess("Maintenance log saved.");
  };

  // ΓöÇΓöÇ Admin Edit & Delete ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  const openEdit = (colName: string, record: any) => {
    setEditTarget({ collection: colName, record });
    setEditData({ ...record });
  };

  const handleSaveEdit = async () => {
    if (!editTarget) return;
    setSaving(true);
    try {
      // Strip read-only / auto-managed fields from the editable payload
      const skipFields = ["id", "createdAt", "photoProof", "timestamp", "lastUpdated", "updatedAt"];
      const payload: Record<string, any> = {};
      Object.entries(editData).forEach(([k, v]) => {
        if (!skipFields.includes(k)) payload[k] = v;
      });
      // Auto-recalculate inventory status when qty/threshold are edited
      if (editTarget.collection === "inventory" && payload.quantity !== undefined && payload.minThreshold !== undefined) {
        payload.status = Number(payload.quantity) <= Number(payload.minThreshold) ? "Low Stock" : "In Stock";
      }
      try {
        await updateDoc(doc(db, editTarget.collection, editTarget.record.id), {
          ...payload,
          updatedAt: new Date().toISOString(),
          ...(editTarget.collection === "inventory" ? { lastUpdated: new Date().toISOString() } : {}),
        });
      } catch (err: any) {
        console.warn(`Firestore update notice on ${editTarget.collection}:`, err?.message || err);
      }

      // Optimistically update list
      const updateList = (prev: any[]) =>
        prev.map((item) => (item.id === editTarget.record.id ? { ...item, ...payload } : item));
      if (editTarget.collection === "operator_logs") setOperatorLogs(updateList);
      else if (editTarget.collection === "inventory") setInventoryItems(updateList);
      else if (editTarget.collection === "compliance_records") setComplianceRecords(updateList);
      else if (editTarget.collection === "consultant_logs") setConsultantLogs(updateList);
      else if (editTarget.collection === "maintenance_logs") setMaintenanceLogs(updateList);

      setEditTarget(null);
      triggerSuccess("Record updated successfully.");
    } catch (err: any) {
      triggerError(`Update notice: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const openDelete = (colName: string, id: string, name: string) => {
    setDeleteTarget({ collection: colName, id, name });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      try {
        await deleteDoc(doc(db, deleteTarget.collection, deleteTarget.id));
      } catch (err: any) {
        console.warn(`Firestore delete notice on ${deleteTarget.collection}:`, err?.message || err);
      }

      // Optimistically update list
      const filterList = (prev: any[]) => prev.filter((item) => item.id !== deleteTarget.id);
      if (deleteTarget.collection === "operator_logs") setOperatorLogs(filterList);
      else if (deleteTarget.collection === "inventory") setInventoryItems(filterList);
      else if (deleteTarget.collection === "compliance_records") setComplianceRecords(filterList);
      else if (deleteTarget.collection === "consultant_logs") setConsultantLogs(filterList);
      else if (deleteTarget.collection === "maintenance_logs") setMaintenanceLogs(filterList);

      setDeleteTarget(null);
      triggerSuccess("Record deleted.");
    } catch (err: any) {
      triggerError(`Delete notice: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  // ΓöÇΓöÇ PDF Report ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  const handleGenerateReport = () => {
    setShowReportModal(true);
  };

  // ── Live aggregated metrics from Firestore ───────────────────────────────────
  const latestLog = operatorLogs[0];
  const avgEffluentCod =
    operatorLogs.length > 0
      ? (operatorLogs.reduce((s, l) => s + (Number(l.codLevel) || 0), 0) / operatorLogs.length).toFixed(1)
      : null;
  const codRemovalLogs = operatorLogs
    .map((l) => parseFloat(l.codRemovalEfficiency))
    .filter((v) => !isNaN(v));
  const avgCodRemovalPct =
    codRemovalLogs.length > 0
      ? `${(codRemovalLogs.reduce((s, v) => s + v, 0) / codRemovalLogs.length).toFixed(1)}%`
      : "—";
  const avgEffluentFlowM3h =
    operatorLogs.length > 0
      ? operatorLogs.reduce((s, l) => s + (Number(l.effluentFlowRate) || 0), 0) / operatorLogs.length
      : 0;
  const dailyChemCost = inventoryItems.reduce((sum, item) => {
    const dailyRate = Number(item.avgDailyConsumption ?? item.dailyUsageRate) || 0;
    const unitCost = Number(item.unitCost) || 0;
    return sum + dailyRate * unitCost;
  }, 0);
  const dailyTreatedM3 = avgEffluentFlowM3h * 24;
  const liveTreatmentCostPerM3 =
    dailyTreatedM3 > 0
      ? ((dailyChemCost + dailyTreatedM3 * 0.055) / dailyTreatedM3).toFixed(3)
      : null;

  // Return null before client hydration is complete.
  // Returning a spinner here causes a server/client tree mismatch because the
  // server HTML contains the spinner div but the real dashboard is rendered
  // client-side ΓÇö React cannot patch that difference. The DashboardLayout
  // wrapper already provides a dark background so there is no visible flash.
  if (!mounted) return null;

  return (
    // suppressHydrationWarning prevents console errors from browser extensions
    // (e.g. BitDefender, BuiltWith) that inject extra attributes like
    // bis_skin_checked="1" into the DOM before React hydrates.
    <div suppressHydrationWarning className="flex h-screen bg-slate-50 dark:bg-[#0b0f19] overflow-hidden text-slate-900 dark:text-gray-100 font-sans transition-colors duration-200 print:block print:h-auto print:overflow-visible print:bg-white print:text-slate-900">

      {/* ΓöÇΓöÇ PDF Management Report Modal ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
      {showReportModal && (
        <WastewaterReport
          user={user}
          operatorLogs={operatorLogs}
          inventoryItems={inventoryItems}
          complianceRecords={complianceRecords}
          maintenanceLogs={maintenanceLogs}
          onClose={() => setShowReportModal(false)}
        />
      )}

      {/* ΓöÇΓöÇ Sidebar ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
      <div className="no-print h-full">
        <Sidebar
          userRole={role}
          userName={user?.name || "User"}
          userEmail={user?.email || ""}
          onLogout={handleLogout}
          activeTab={activeTab}
          onTabSelect={setActiveTab}
        />
      </div>

      {/* ── Main Content ─────────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto p-6 md:p-10 no-print">

        {/* Global Workspace Utility Bar (Visible Across All Tabs) */}
        <div className="max-w-7xl mx-auto mb-6 pb-4 border-b border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Colombo Industrial ETP • Plant 01
            </span>
          </div>
          <div className="flex items-center gap-3">
            <NotificationCenter />
            <ThemeToggle variant="button" />
          </div>
        </div>

        {/* Read-Only Banner */}
        {isReadOnly && (
          <div className="max-w-7xl mx-auto mb-6 p-4 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 rounded-lg flex items-center gap-3 text-sm text-amber-800 dark:text-amber-200 shadow-sm">
            <Eye className="w-5 h-5 text-amber-500 dark:text-amber-400 shrink-0" />
            <span>You are in <strong>Read-Only mode</strong>. As <strong>{role}</strong>, you can view all data but cannot submit or modify records.</span>
          </div>
        )}

        {/* Success Toast */}
        {actionSuccess && (
          <div className="max-w-7xl mx-auto mb-6 p-4 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 rounded-lg flex items-center gap-3 text-sm text-emerald-800 dark:text-emerald-200 shadow-sm animate-fadeIn">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 dark:text-emerald-400 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Error Toast */}
        {actionError && (
          <div className="max-w-7xl mx-auto mb-6 p-4 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 rounded-lg flex items-center gap-3 text-sm text-rose-800 dark:text-rose-200 shadow-sm animate-fadeIn">
            <AlertTriangle className="w-5 h-5 text-rose-500 dark:text-rose-400 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* ── TAB 1: OVERVIEW ─────────────────────────────────────────────────── */}
        {activeTab === "overview" && (
          <div className="space-y-6 max-w-7xl mx-auto">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Dashboard Metrics</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">Real-time SCADA telemetry &amp; plant performance</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  <span>Influent / Outflow</span>
                  <Droplets className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                </div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                  {latestLog ? `${latestLog.influentFlowRate} / ${latestLog.effluentFlowRate}` : "—"} <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">m³/h</span>
                </div>
                <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-2 flex items-center gap-1 font-medium">
                  <TrendingUp className="w-3 h-3" />
                  <span>{latestLog ? (latestLog.effluentFlowRate <= latestLog.influentFlowRate ? "Mass Balance Verified" : "Flow Check Required") : "Awaiting Telemetry"}</span>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  <span>Avg COD Conc.</span>
                  <Activity className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                </div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">{avgEffluentCod ?? "—"} <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">mg/L</span></div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">Avg COD Removal: {avgCodRemovalPct}</div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  <span>Compliance Rate</span>
                  <ShieldCheck className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                </div>
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">
                  {complianceRecords.length > 0
                    ? `${((complianceRecords.filter((r) => r.status !== "Violation").length / complianceRecords.length) * 100).toFixed(1)}%`
                    : "—"}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">CEA Sri Lanka Standards</div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  <span>Treatment Cost</span>
                  <Building className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                </div>
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-2">{liveTreatmentCostPerM3 ? `$${liveTreatmentCostPerM3}` : "—"} <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">/ m³</span></div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">Power &amp; Chemical Usage</div>
              </div>
            </div>

            {/* Live Parameter Table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Main Quality Parameters</h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Live thresholds &amp; effluent limits — CEA Sri Lanka (Gazette 2264/17)</p>
                </div>
                <button
                  id="btn-generate-report"
                  onClick={handleGenerateReport}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-semibold transition-all text-sm shadow-md shadow-blue-500/20 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Generate PDF Report</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: "PH VALUE", val: latestLog ? `${latestLog.phLevel} pH` : "—", range: "Range: 6.0 – 8.5 pH", ok: latestLog ? latestLog.phLevel >= 6.0 && latestLog.phLevel <= 8.5 : true },
                  { label: "COD", val: latestLog ? `${latestLog.codLevel} mg/L` : "—", range: "Max Limit: 250 mg/L", ok: latestLog ? latestLog.codLevel <= 250 : true },
                  { label: "BOD", val: latestLog ? `${latestLog.bodLevel} mg/L` : "—", range: "Max Limit: 30 mg/L", ok: latestLog ? latestLog.bodLevel <= 30 : true },
                  { label: "TSS", val: latestLog ? `${latestLog.tssLevel} mg/L` : "—", range: "Max Limit: 50 mg/L", ok: latestLog ? latestLog.tssLevel <= 50 : true },
                ].map((p) => (
                  <div key={p.label} className={`p-4 rounded-lg border ${p.ok ? "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/70" : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60"}`}>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">{p.label}</div>
                    <div className={`text-2xl font-bold mt-1 ${p.ok ? "text-slate-900 dark:text-white" : "text-rose-700 dark:text-rose-300"}`}>{p.val}</div>
                    <div className={`text-xs mt-1 ${p.ok ? "text-slate-500 dark:text-slate-400" : "text-rose-600 dark:text-rose-400"}`}>{p.range}</div>
                    {!p.ok && <div className="text-xs text-rose-600 dark:text-rose-400 font-bold mt-1">⚠ VIOLATION</div>}
                  </div>
                ))}
              </div>

              <div className="mt-8">
                <CodChart operatorLogs={operatorLogs} />
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 2: OPERATOR LOG ──────────────────────────────────────────────── */}
        {activeTab === "operator" && (
          <div className="max-w-7xl mx-auto">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Operator Log</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">Record hourly plant telemetry &amp; operational parameters</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {canEditOperatorLog && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                    <Plus className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
                    <span>New Log Entry</span>
                  </h3>

                  {opValidationError && (
                    <div className="mb-4 p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 rounded-lg text-sm text-rose-700 dark:text-rose-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{opValidationError}</span>
                    </div>
                  )}

                  <form onSubmit={handleAddOperatorLog} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Influent Flow (m³/h)</label>
                        <input type="number" step="0.1" min="0" value={opInfluent} onChange={(e) => setOpInfluent(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Effluent Flow (m³/h)</label>
                        <input type="number" step="0.1" min="0" value={opEffluent} onChange={(e) => setOpEffluent(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                    </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Influent COD (mg/L)</label>
                        <input type="number" min="0" value={opInfluentCod} onChange={(e) => setOpInfluentCod(e.target.value)} placeholder="e.g. 760" className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">pH Level <span className="text-slate-500 dark:text-slate-400 font-normal normal-case">(0 – 14)</span></label>
                        <input type="number" step="0.1" min="0" max="14" value={opPh} onChange={(e) => setOpPh(e.target.value)}
                          className={`w-full px-3 py-2 border rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 ${(Number(opPh) < 0 || Number(opPh) > 14) ? "border-rose-400 dark:border-rose-500 bg-rose-50 dark:bg-rose-950/40" : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"}`}
                        />
                        {(Number(opPh) < 0 || Number(opPh) > 14) && <p className="text-xs text-rose-500 dark:text-rose-400 mt-1">pH must be 0 – 14</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Effluent COD (mg/L)</label>
                        <input type="number" min="0" value={opCod} onChange={(e) => setOpCod(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">BOD (mg/L)</label>
                        <input type="number" min="0" value={opBod} onChange={(e) => setOpBod(e.target.value)}
                          className={`w-full px-3 py-2 border rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 ${Number(opBod) > Number(opCod) ? "border-rose-400 dark:border-rose-500 bg-rose-50 dark:bg-rose-950/40" : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"}`}
                        />
                        {Number(opBod) > Number(opCod) && <p className="text-xs text-rose-500 dark:text-rose-400 mt-1">BOD cannot exceed COD</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">TSS (mg/L)</label>
                        <input type="number" min="0" value={opTss} onChange={(e) => setOpTss(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                    </div>

                    {/* COD Removal Efficiency Auto-Calc */}
                    <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 rounded-lg">
                      <div className="text-xs font-semibold text-blue-700 dark:text-blue-300 uppercase tracking-wider">COD Removal Efficiency (Auto)</div>
                      <div className="text-lg font-bold text-blue-900 dark:text-blue-100 mt-1">{codRemovalEfficiency()}</div>
                      <div className="text-xs text-blue-600 dark:text-blue-400">= ((Influent COD − Effluent COD) / Influent COD) × 100</div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Remarks &amp; Observations</label>
                      <textarea rows={3} value={opRemarks} onChange={(e) => setOpRemarks(e.target.value)} placeholder="Equalization tank level, dosing status..." className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
                    </div>

                    {/* Mandatory Image Upload */}
                    <ImageUploader
                      label="Shift Inspection Photo"
                      required
                      onImageCapture={setOpPhoto}
                      currentImage={opPhoto}
                    />

                    <button type="submit" className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-all cursor-pointer">
                      Submit Log Entry
                    </button>
                  </form>
                </div>
              )}

              <div className={`${canEditOperatorLog ? "xl:col-span-2" : "xl:col-span-3"} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm`}>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Recent Shift Logs</h3>
                <div className="space-y-4">
                  {operatorLogs.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                      No operator shift logs recorded yet.
                    </div>
                  ) : (
                    operatorLogs.map((log, idx) => (
                      <div key={`${log.id || 'op'}-${idx}`} className="p-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 rounded-lg">
                        <div className="flex items-center justify-between text-sm mb-3">
                          <span className="font-semibold text-slate-900 dark:text-white">{log.operatorName}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 dark:text-slate-400 text-xs">{new Date(log.timestamp).toLocaleString()}</span>
                            {isAdmin && (
                              <>
                                <button onClick={() => openEdit("operator_logs", log)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded transition-colors cursor-pointer" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                                <button onClick={() => openDelete("operator_logs", log.id, log.operatorName)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded transition-colors cursor-pointer" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-sm font-medium mb-2">
                          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 rounded text-center text-xs text-slate-900 dark:text-slate-100"><div className="text-slate-500 dark:text-slate-400">Inf</div>{log.influentFlowRate}</div>
                          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 rounded text-center text-xs text-slate-900 dark:text-slate-100"><div className="text-slate-500 dark:text-slate-400">Eff</div>{log.effluentFlowRate}</div>
                          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 rounded text-center text-xs text-slate-900 dark:text-slate-100"><div className="text-slate-500 dark:text-slate-400">pH</div>{log.phLevel}</div>
                          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 rounded text-center text-xs text-slate-900 dark:text-slate-100"><div className="text-slate-500 dark:text-slate-400">COD</div>{log.codLevel}</div>
                          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 rounded text-center text-xs text-slate-900 dark:text-slate-100"><div className="text-slate-500 dark:text-slate-400">BOD</div>{log.bodLevel ?? "—"}</div>
                          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 rounded text-center text-xs text-slate-900 dark:text-slate-100"><div className="text-slate-500 dark:text-slate-400">TSS</div>{log.tssLevel ?? "—"}</div>
                        </div>
                        {(log.codRemovalEfficiency !== undefined && log.codRemovalEfficiency !== null) && (
                          <div className="text-xs text-blue-700 dark:text-cyan-400 font-semibold mb-1">
                            COD Removal: {String(log.codRemovalEfficiency).includes("%") ? log.codRemovalEfficiency : `${log.codRemovalEfficiency}%`}
                          </div>
                        )}
                        <p className="text-sm text-slate-600 dark:text-slate-300 italic">{log.remarks ? `"${log.remarks}"` : "No remarks recorded."}</p>
                        {(log.photoProof || log.proofUrl) && (
                          <div className="mt-2 relative inline-block group cursor-pointer" onClick={() => setViewPhoto(log.photoProof || log.proofUrl)}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={log.photoProof || log.proofUrl} alt="Shift proof" className="w-20 h-16 object-cover rounded border border-slate-200 dark:border-slate-700 transition-all group-hover:brightness-75" />
                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              <div className="bg-black/60 rounded-full p-1">
                                <Maximize2 className="w-3.5 h-3.5 text-white" />
                              </div>
                            </div>
                            <span className="absolute -bottom-5 left-0 text-[10px] text-blue-600 dark:text-cyan-400 font-semibold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">View photo</span>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ΓöÇΓöÇ TAB 3: INVENTORY ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
        {activeTab === "inventory" && (
          <InventoryTab
            inventoryItems={inventoryItems}
            auditLog={auditLog}
            isAdmin={isAdmin}
            canEdit={canEditInventory}
            userName={user?.name || "Operator"}
            token={token}
            onSuccess={triggerSuccess}
            onError={triggerError}
          />
        )}

        {/* ── TAB 4: COMPLIANCE ────────────────────────────────────────────────── */}
        {activeTab === "compliance" && (
          <div className="max-w-7xl mx-auto">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Compliance Audits</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">Record and review environmental quality metrics — CEA Sri Lanka</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {canEditCompliance && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                    <Plus className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
                    <span>Log Compliance Metric</span>
                  </h3>
                  <form onSubmit={handleAddCompliance} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Parameter</label>
                      <input type="text" value={compParam} onChange={(e) => setCompParam(e.target.value)} placeholder="e.g. COD / BOD / TSS" className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Measured Value</label>
                        <input type="number" step="0.1" value={compVal} onChange={(e) => setCompVal(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Limit</label>
                        <input type="number" step="0.1" value={compLimit} onChange={(e) => setCompLimit(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                    </div>
                    <button type="submit" className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-all cursor-pointer">Save Record</button>
                  </form>
                </div>
              )}

              <div className={`${canEditCompliance ? "xl:col-span-2" : "xl:col-span-3"} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm`}>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Historical Audit Records</h3>
                <div className="space-y-3">
                  {complianceRecords.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                      No compliance records logged yet.
                    </div>
                  ) : (
                    complianceRecords.map((rec, idx) => (
                      <div key={`${rec.id || 'comp'}-${idx}`} className="p-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white text-base">{rec.parameterName}</div>
                          <div className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                            Measured: <span className="text-slate-800 dark:text-slate-200 font-medium">{rec.measuredValue} {rec.unit}</span> (Limit: {rec.permissibleLimit} {rec.unit})
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${
                            rec.status === "Violation"
                              ? "bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-500/15 dark:border-rose-500/30 dark:text-rose-300"
                              : rec.status === "Warning"
                                ? "bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300"
                                : "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300"
                          }`}>
                            {rec.status}
                          </span>
                          {isAdmin && (
                            <>
                              <button onClick={() => openEdit("compliance_records", rec)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 rounded cursor-pointer" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                              <button onClick={() => openDelete("compliance_records", rec.id, rec.parameterName)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 5: CONSULTANTS LOG ────────────────────────────────────────────── */}
        {activeTab === "consultant" && (
          <div className="max-w-7xl mx-auto">
            {!canAccessConsultantLog ? (
              <div className="p-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-xl text-center max-w-lg mx-auto mt-10">
                <Lock className="w-12 h-12 text-slate-400 dark:text-slate-500 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Access Denied</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Your role (<strong>{role}</strong>) does not have permission to view Consultant Logs.</p>
              </div>
            ) : (
              <>
                <div className="mb-6">
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Consultants Log</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">View and log expert technical observations</p>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                  {canEditConsultantLog && (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                        <Plus className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                        <span>New Observation</span>
                      </h3>
                      <form onSubmit={handleAddConsultantLog} className="space-y-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Topic</label>
                          <input type="text" required value={consTopic} onChange={(e) => setConsTopic(e.target.value)} placeholder="e.g. Sludge Volume Index (SVI)" className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Observation</label>
                          <textarea rows={3} required value={consObs} onChange={(e) => setConsObs(e.target.value)} placeholder="Detailed process audit findings..." className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Recommendations</label>
                          <textarea rows={3} value={consRec} onChange={(e) => setConsRec(e.target.value)} placeholder="Specific actions required..." className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
                        </div>
                        <button type="submit" className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-all cursor-pointer">Post Consultant Log</button>
                      </form>
                    </div>
                  )}

                  <div className={`${canEditConsultantLog ? "xl:col-span-2" : "xl:col-span-3"} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm`}>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Technical Observations</h3>
                    <div className="space-y-4">
                      {consultantLogs.length === 0 ? (
                        <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                          No consultant observations recorded yet.
                        </div>
                      ) : (
                        consultantLogs.map((log, idx) => (
                          <div key={`${log.id || 'cons'}-${idx}`} className="p-5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 rounded-xl">
                            <div className="flex items-center justify-between text-indigo-700 dark:text-indigo-400 font-semibold mb-3">
                              <span className="text-base">{log.topic}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{log.consultantName}</span>
                                {isAdmin && (
                                  <>
                                    <button onClick={() => openEdit("consultant_logs", log)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 rounded cursor-pointer" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                                    <button onClick={() => openDelete("consultant_logs", log.id, log.topic)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                                  </>
                                )}
                              </div>
                            </div>
                            <p className="text-sm text-slate-700 dark:text-slate-300 mb-3 leading-relaxed"><strong>Observation:</strong> {log.observation}</p>
                            {log.recommendations && (
                              <div className="p-4 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-800/50 rounded-lg text-sm text-indigo-900 dark:text-indigo-200">
                                <strong>Recommendation:</strong> {log.recommendations}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ── TAB 6: MAINTENANCE LOGS ───────────────────────────────────────────── */}
        {activeTab === "maintenance" && (
          <div className="max-w-7xl mx-auto">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Maintenance Logs</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">Track equipment repairs and preventive tasks</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {canEditMaintenance && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                    <Plus className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
                    <span>Log Maintenance</span>
                  </h3>
                  <form onSubmit={handleAddMaintenance} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Equipment Name</label>
                      <input type="text" required value={maintEquip} onChange={(e) => setMaintEquip(e.target.value)} placeholder="e.g. Sludge Recirculation Pump" className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Maintenance Type</label>
                      <select value={maintType} onChange={(e) => setMaintType(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                        <option value="Preventive">Preventive</option>
                        <option value="Breakdown">Breakdown</option>
                        <option value="Calibration">Calibration</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Cost (USD)</label>
                      <input type="number" min="0" step="1" value={maintCost} onChange={(e) => setMaintCost(e.target.value)} placeholder="e.g. 285" className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">Description</label>
                      <textarea rows={3} value={maintDesc} onChange={(e) => setMaintDesc(e.target.value)} placeholder="Work details..." className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
                    </div>
                    <button type="submit" className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-all cursor-pointer">Save Record</button>
                  </form>
                </div>
              )}

              <div className={`${canEditMaintenance ? "xl:col-span-2" : "xl:col-span-3"} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm`}>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Maintenance History</h3>
                <div className="space-y-3">
                  {maintenanceLogs.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                      No maintenance logs recorded yet.
                    </div>
                  ) : (
                    maintenanceLogs.map((log, idx) => (
                      <div key={`${log.id || 'maint'}-${idx}`} className="p-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 rounded-lg flex flex-col sm:flex-row justify-between gap-4">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white text-base">{log.equipmentName}</div>
                          <div className="text-sm text-slate-500 dark:text-slate-400 mt-1">{log.maintenanceType} • Performed by {log.technicianName}</div>
                          {log.description && <div className="text-sm text-slate-700 dark:text-slate-300 mt-2">{log.description}</div>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`px-3 py-1 border text-xs font-bold rounded-full inline-block ${
                            log.status === "Completed"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                              : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                          }`}>{log.status}</span>
                          {isAdmin && (
                            <>
                              <button onClick={() => openEdit("maintenance_logs", log)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 rounded cursor-pointer" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                              <button onClick={() => openDelete("maintenance_logs", log.id, log.equipmentName)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* ── Edit Record Modal ──────────────────────────────────────────────────── */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden animate-slideUp">
            <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Pencil className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                Edit Record
              </h3>
              <button onClick={() => setEditTarget(null)} aria-label="Close edit modal" className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-3 max-h-96 overflow-y-auto">
              {Object.entries(editData)
                .filter(([k]) => !["id", "createdAt", "photoProof"].includes(k))
                .map(([key, val]) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase mb-1">{key.replace(/([A-Z])/g, " $1")}</label>
                    <input
                      type="text"
                      value={String(val ?? "")}
                      onChange={(e) => setEditData((prev) => ({ ...prev, [key]: e.target.value }))}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                ))}
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex gap-3 justify-end">
              <button onClick={() => setEditTarget(null)} className="px-5 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-sm cursor-pointer">Cancel</button>
              <button onClick={handleSaveEdit} disabled={saving} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-lg text-sm flex items-center gap-2 cursor-pointer">
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirm Modal ───────────────────────────────────────────────── */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-sm p-6 animate-slideUp">
            <div className="text-center mb-4">
              <div className="w-12 h-12 bg-rose-100 dark:bg-rose-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                <Trash2 className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Delete Record</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Delete <strong className="text-slate-900 dark:text-white">{deleteTarget.name}</strong>? This action cannot be undone and removes from the audit trail.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-2 px-4 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition-all cursor-pointer">Cancel</button>
              <button onClick={handleConfirmDelete} disabled={deleting} className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-sm font-bold flex items-center justify-center gap-2 cursor-pointer">
                {deleting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Photo Lightbox Modal ───────────────────────────────────────────────── */}
      {viewPhoto && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn"
          onClick={() => setViewPhoto(null)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] w-full flex items-center justify-center animate-slideUp"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              onClick={() => setViewPhoto(null)}
              aria-label="Close photo preview"
              className="absolute -top-3 -right-3 z-10 w-9 h-9 bg-white dark:bg-slate-800 rounded-full shadow-lg flex items-center justify-center text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Full-size image */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={viewPhoto}
              alt="Shift inspection photo"
              className="max-h-[85vh] max-w-full rounded-xl shadow-2xl border-2 border-white/20 object-contain"
            />

            {/* Caption */}
            <div className="absolute bottom-0 left-0 right-0 text-center py-2">
              <span className="text-xs text-white/80 bg-black/50 px-3 py-1 rounded-full">Shift Inspection Photo · Click outside or press Esc to close</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
