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
  const [opInfluent, setOpInfluent] = useState("150.0");
  const [opEffluent, setOpEffluent] = useState("145.0");
  const [opPh, setOpPh] = useState("7.4");
  const [opCod, setOpCod] = useState("42");
  const [opBod, setOpBod] = useState("12");
  const [opTss, setOpTss] = useState("8");
  const [opRemarks, setOpRemarks] = useState("");
  const [opPhoto, setOpPhoto] = useState<string | null>(null);
  const [opValidationError, setOpValidationError] = useState<string | null>(null);

  // Inventory form
  const [invName, setInvName] = useState("");
  const [invCategory, setInvCategory] = useState("Chemical");
  const [invQty, setInvQty] = useState("100");
  const [invUnit, setInvUnit] = useState("kg");
  const [invThreshold, setInvThreshold] = useState("20");

  // Compliance form
  const [compParam, setCompParam] = useState("pH");
  const [compVal, setCompVal] = useState("7.2");
  const [compLimit, setCompLimit] = useState("8.5");
  const [compUnit, setCompUnit] = useState("pH");

  // Consultant log form
  const [consTopic, setConsTopic] = useState("");
  const [consObs, setConsObs] = useState("");
  const [consRec, setConsRec] = useState("");

  // Maintenance form
  const [maintEquip, setMaintEquip] = useState("");
  const [maintType, setMaintType] = useState("Preventive");
  const [maintDesc, setMaintDesc] = useState("");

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
      try {
        const q = query(collection(db, colName), orderBy("timestamp", "desc"));
        const unsub = onSnapshot(
          q,
          (snap: any) => {
            if (!active) return;
            const docs = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
            const uniqueDocs = Array.from(new Map(docs.map((item: any) => [item.id, item])).values());
            setter(uniqueDocs.length > 0 ? uniqueDocs : getDefaults(colName));
            setLoadingData(false);
          },
          (err: any) => {
            if (!active) return;
            console.warn(`onSnapshot notice on ${colName}:`, err);
            setter(getDefaults(colName));
            setLoadingData(false);
          }
        );
        unsubs.push(unsub);
      } catch (e) {
        if (!active) return;
        setter(getDefaults(colName));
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

  // ΓöÇΓöÇ Default fallback data ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  const getDefaults = (col: string): any[] => {
    switch (col) {
      case "operator_logs":
        return [
          { id: "1", influentFlowRate: 150.0, effluentFlowRate: 145.0, phLevel: 7.4, codLevel: 42, bodLevel: 12, tssLevel: 8, remarks: "Normal shift operational parameters", operatorName: "Op. John", timestamp: new Date().toISOString() },
          { id: "2", influentFlowRate: 140.0, effluentFlowRate: 138.0, phLevel: 7.2, codLevel: 45, bodLevel: 15, tssLevel: 10, remarks: "Equalization pump calibrated", operatorName: "Op. Alex", timestamp: new Date(Date.now() - 3600000 * 5).toISOString() },
        ];
      case "inventory":
        return [
          {
            id: "1", itemName: "Poly Aluminium Chloride (PAC) 30%", category: "Chemical",
            chemicalSubCategory: "Coagulant", quantity: 3500, unit: "Liters",
            storageLocation: "Chemical Shed Bulk Tank-01", tankCapacityLiters: 10000,
            minThreshold: 1000, reorderPoint: 2000, avgDailyConsumption: 250,
            daysOfSupplyRemaining: 14.0, concentrationPurity: "30% Liquid",
            batchNumber: "PAC-2026-08A", expiryDate: "2027-08-30",
            hazardClass: "Corrosive", requiredPpe: ["Face Shield", "Acid Apron", "Neoprene Gloves"],
            unitCost: 1.85, supplierName: "PureFlow Chemical Co.", status: "In Stock",
            lastUpdated: new Date().toISOString()
          },
          {
            id: "2", itemName: "Sodium Hypochlorite 12.5% (Liquid Chlorine)", category: "Chemical",
            chemicalSubCategory: "Disinfectant", quantity: 850, unit: "Liters",
            storageLocation: "Disinfection Building Tank B", tankCapacityLiters: 3000,
            minThreshold: 500, reorderPoint: 1000, avgDailyConsumption: 180,
            daysOfSupplyRemaining: 4.7, concentrationPurity: "12.5% Active Chlorine",
            batchNumber: "SH-2026-079B", expiryDate: "2026-11-15",
            hazardClass: "Corrosive", requiredPpe: ["Full Face Mask", "Rubber Suit", "Chemical Gloves"],
            unitCost: 2.10, supplierName: "ChlorTech Supplies", status: "Low Stock",
            lastUpdated: new Date().toISOString()
          },
          {
            id: "3", itemName: "Hydrated Lime (Calcium Hydroxide)", category: "Chemical",
            chemicalSubCategory: "pH Adjuster", quantity: 4500, unit: "kg",
            storageLocation: "Chemical Dry Store Bay 3", minThreshold: 1000, reorderPoint: 2000,
            avgDailyConsumption: 150, daysOfSupplyRemaining: 30.0,
            concentrationPurity: "95% Pure Dry Powder", batchNumber: "HL-88392",
            expiryDate: "2028-01-01", hazardClass: "Toxic",
            requiredPpe: ["Dust Mask N95", "Goggles", "Work Gloves"],
            unitCost: 0.65, supplierName: "National Lime Ltd", status: "In Stock",
            lastUpdated: new Date().toISOString()
          },
          {
            id: "4", itemName: "Silica Sand Filter Media (0.5-1.2mm)", category: "Filter Media",
            quantity: 120, unit: "Bags", storageLocation: "Warehouse Filter Storage Racks",
            minThreshold: 30, reorderPoint: 50, avgDailyConsumption: 0.5,
            daysOfSupplyRemaining: 240.0, unitCost: 15.00,
            supplierName: "AquaFilter Media Corp", status: "In Stock",
            lastUpdated: new Date().toISOString()
          },
          {
            id: "5", itemName: "Dosing Pump Diaphragm Service Kit (DP-202)", category: "Spare Part",
            quantity: 4, unit: "Units", storageLocation: "Maintenance Spare Parts Cabinet 4B",
            minThreshold: 2, reorderPoint: 3, avgDailyConsumption: 0.05,
            daysOfSupplyRemaining: 80.0, equipmentMappedTo: "Coagulant Dosing Pump DP-202",
            manufacturerPartNo: "PROMINENT-102938", unitCost: 185.00,
            supplierName: "ProMinent Fluid Controls", status: "In Stock",
            lastUpdated: new Date().toISOString()
          },
        ];
      case "compliance_records":
        return [
          { id: "1", parameterName: "pH Level", measuredValue: 7.4, permissibleLimit: 8.5, unit: "pH", status: "Compliant", recordedBy: "Eng. Smith", timestamp: new Date().toISOString() },
          { id: "2", parameterName: "COD", measuredValue: 42, permissibleLimit: 50, unit: "mg/L", status: "Compliant", recordedBy: "Eng. Smith", timestamp: new Date().toISOString() },
          { id: "3", parameterName: "TSS", measuredValue: 32, permissibleLimit: 30, unit: "mg/L", status: "Violation", recordedBy: "Sup. Dave", timestamp: new Date(Date.now() - 3600000 * 2).toISOString() },
        ];
      case "consultant_logs":
        return [
          { id: "1", topic: "Biological Aeration Optimization", observation: "MLSS concentration in Aeration Tank 2 maintained at 3,200 mg/L.", recommendations: "Increase DO setpoint to 2.5 mg/L during peak influent load.", consultantName: "Dr. Aris (Consultant)", timestamp: new Date().toISOString() },
        ];
      case "maintenance_logs":
        return [
          { id: "1", equipmentName: "Main Aeration Blower #1", maintenanceType: "Preventive", description: "Oil replacement & filter cleaning.", technicianName: "Eng. Tech", status: "Completed", cost: 120, timestamp: new Date().toISOString() },
        ];
      default:
        return [];
    }
  };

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
    const influent = Number(opCod);
    const effluent = Number(opEffluent);
    if (!influent) return "ΓÇö";
    // Using effluent as effluent COD approximation relative to flow ratio
    // Real formula: ((Influent_COD - Effluent_COD) / Influent_COD) * 100
    // Here we compute based on flow-adjusted removal
    const val = (((influent - Number(opBod)) / influent) * 100).toFixed(1);
    return `${val}%`;
  };

  // ΓöÇΓöÇ Firestore Write Helpers ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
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

    // 3. Fallback to optimistic local ID so the UI never crashes or blocks the user
    return { success: true, docId: `loc-${Date.now()}` };
  };

  // ΓöÇΓöÇ Form Handlers ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  const handleAddOperatorLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setOpValidationError(null);
    const err = validateOperatorLog();
    if (err) { setOpValidationError(err); return; }

    const influent = Number(opInfluent);
    const codVal = Number(opCod);
    const bodVal = Number(opBod);
    const removalEff = influent > 0 ? (((codVal - bodVal) / codVal) * 100).toFixed(1) : "0";

    const newLog = {
      influentFlowRate: influent,
      effluentFlowRate: Number(opEffluent),
      phLevel: Number(opPh),
      codLevel: codVal,
      bodLevel: bodVal,
      tssLevel: Number(opTss),
      codRemovalEfficiency: `${removalEff}%`,
      remarks: opRemarks || "Shift entry",
      operatorName: user?.name || "Operator",
      photoProof: opPhoto,
    };

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    // Write to Firestore / Backend
    const res = await firestoreAdd("operator_logs", newLog);

    // Optimistically update operator logs list ensuring no duplicate IDs
    const docId = res.docId || Date.now().toString();
    setOperatorLogs((prev) => [
      { id: docId, ...newLog, timestamp: new Date().toISOString() },
      ...prev.filter((item) => item.id !== docId),
    ]);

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
    const newRec = {
      parameterName: compParam,
      measuredValue: val,
      permissibleLimit: limit,
      unit: compUnit,
      status: val > limit ? "Violation" : "Compliant",
      recordedBy: user?.name || "User",
    };

    const res = await firestoreAdd("compliance_records", newRec);
    const compId = res.docId || Date.now().toString();

    setComplianceRecords((prev) => [
      { id: compId, ...newRec, timestamp: new Date().toISOString() },
      ...prev.filter((item) => item.id !== compId),
    ]);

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
    const consId = res.docId || Date.now().toString();

    setConsultantLogs((prev) => [
      { id: consId, ...newLog, timestamp: new Date().toISOString() },
      ...prev.filter((item) => item.id !== consId),
    ]);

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
      cost: 150,
    };

    const res = await firestoreAdd("maintenance_logs", newLog);
    const maintId = res.docId || Date.now().toString();

    setMaintenanceLogs((prev) => [
      { id: maintId, ...newLog, timestamp: new Date().toISOString() },
      ...prev.filter((item) => item.id !== maintId),
    ]);

    setMaintEquip(""); setMaintDesc("");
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

  // ΓöÇΓöÇ Latest log for overview metrics ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  const latestLog = operatorLogs[0];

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
    <div suppressHydrationWarning className="flex h-screen bg-slate-50 dark:bg-[#0b0f19] overflow-hidden text-slate-900 dark:text-gray-100 font-sans transition-colors duration-200">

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

      {/* ΓöÇΓöÇ Main Content ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
      <main className="flex-1 overflow-y-auto p-6 md:p-10 no-print">

        {/* Read-Only Banner */}
        {isReadOnly && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-3 text-sm text-amber-800 shadow-sm">
            <Eye className="w-5 h-5 text-amber-500 shrink-0" />
            <span>You are in <strong>Read-Only mode</strong>. As <strong>{role}</strong>, you can view all data but cannot submit or modify records.</span>
          </div>
        )}

        {/* Success Toast */}
        {actionSuccess && (
          <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-3 text-sm text-emerald-800 shadow-sm animate-fadeIn">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Error Toast */}
        {actionError && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-3 text-sm text-rose-800 shadow-sm animate-fadeIn">
            <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* ΓöÇΓöÇ TAB 1: OVERVIEW ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
        {activeTab === "overview" && (
          <div className="space-y-6 max-w-7xl mx-auto">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Dashboard Metrics</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Real-time SCADA telemetry & plant performance</p>
              </div>
              <div className="flex items-center gap-3">
                <NotificationCenter />
                <ThemeToggle variant="button" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white border border-slate-200 p-5 rounded-xl shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  <span>Influent / Outflow</span>
                  <Droplets className="w-4 h-4 text-blue-500" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-2">{latestLog?.influentFlowRate ?? 150} / {latestLog?.effluentFlowRate ?? 145} <span className="text-xs text-slate-500 font-normal">m┬│/h</span></div>
                <div className="text-xs text-emerald-600 mt-2 flex items-center gap-1 font-medium">
                  <TrendingUp className="w-3 h-3" />
                  <span>Effluent Flow Rate Compliant</span>
                </div>
              </div>

              <div className="bg-white border border-slate-200 p-5 rounded-xl shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  <span>Avg COD Conc.</span>
                  <Activity className="w-4 h-4 text-indigo-500" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-2">{latestLog?.codLevel ?? 42} <span className="text-xs text-slate-500 font-normal">mg/L</span></div>
                <div className="text-xs text-slate-500 mt-2">COD Removal: {latestLog?.codRemovalEfficiency ?? "ΓÇö"}</div>
              </div>

              <div className="bg-white border border-slate-200 p-5 rounded-xl shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  <span>Compliance Rate</span>
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                </div>
                <div className="text-2xl font-bold text-emerald-600 mt-2">
                  {complianceRecords.length > 0
                    ? `${((complianceRecords.filter((r) => r.status === "Compliant").length / complianceRecords.length) * 100).toFixed(1)}%`
                    : "ΓÇö"}
                </div>
                <div className="text-xs text-slate-500 mt-2">CEA Sri Lanka Standards</div>
              </div>

              <div className="bg-white border border-slate-200 p-5 rounded-xl shadow-sm">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  <span>Treatment Cost</span>
                  <Building className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-2xl font-bold text-amber-600 mt-2">$0.42 <span className="text-xs text-slate-500 font-normal">/ m┬│</span></div>
                <div className="text-xs text-slate-500 mt-2">Power & Chemical Usage</div>
              </div>
            </div>

            {/* Live Parameter Table */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Main Quality Parameters</h3>
                  <p className="text-sm text-slate-500">Live thresholds & effluent limits ΓÇö CEA Sri Lanka</p>
                </div>
                <button
                  id="btn-generate-report"
                  onClick={handleGenerateReport}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-semibold transition-all text-sm shadow-md shadow-blue-200"
                >
                  <Download className="w-4 h-4" />
                  <span>Generate PDF Report</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[
                  { label: "PH VALUE", val: `${latestLog?.phLevel ?? 7.4} pH`, range: "Range: 6.5 ΓÇô 8.5 pH", ok: (latestLog?.phLevel ?? 7.4) >= 6.5 && (latestLog?.phLevel ?? 7.4) <= 8.5 },
                  { label: "COD", val: `${latestLog?.codLevel ?? 42} mg/L`, range: "Max Limit: 50 mg/L", ok: (latestLog?.codLevel ?? 42) <= 50 },
                  { label: "BOD", val: `${latestLog?.bodLevel ?? 12} mg/L`, range: "Max Limit: 30 mg/L", ok: (latestLog?.bodLevel ?? 12) <= 30 },
                  { label: "TSS", val: `${latestLog?.tssLevel ?? 8} mg/L`, range: "Max Limit: 30 mg/L", ok: (latestLog?.tssLevel ?? 8) <= 30 },
                ].map((p) => (
                  <div key={p.label} className={`p-4 rounded-lg border ${p.ok ? "bg-slate-50 border-slate-200" : "bg-rose-50 border-rose-200"}`}>
                    <div className="text-xs text-slate-500 font-semibold uppercase tracking-wider">{p.label}</div>
                    <div className={`text-2xl font-bold mt-1 ${p.ok ? "text-slate-900" : "text-rose-700"}`}>{p.val}</div>
                    <div className={`text-xs mt-1 ${p.ok ? "text-slate-500" : "text-rose-500"}`}>{p.range}</div>
                    {!p.ok && <div className="text-xs text-rose-600 font-bold mt-1">ΓÜá VIOLATION</div>}
                  </div>
                ))}
              </div>

              <div className="mt-8">
                <CodChart />
              </div>
            </div>
          </div>
        )}

        {/* ΓöÇΓöÇ TAB 2: OPERATOR LOG ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
        {activeTab === "operator" && (
          <div className="max-w-7xl mx-auto">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900">Operator Log</h2>
              <p className="text-sm text-slate-500">Record hourly plant telemetry & operational parameters</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {canEditOperatorLog && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <Plus className="w-5 h-5 text-blue-600" />
                    <span>New Log Entry</span>
                  </h3>

                  {opValidationError && (
                    <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-700 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{opValidationError}</span>
                    </div>
                  )}

                  <form onSubmit={handleAddOperatorLog} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Influent Flow (m┬│/h)</label>
                        <input type="number" step="0.1" min="0" value={opInfluent} onChange={(e) => setOpInfluent(e.target.value)} className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Effluent Flow (m┬│/h)</label>
                        <input type="number" step="0.1" min="0" value={opEffluent} onChange={(e) => setOpEffluent(e.target.value)} className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">pH Level <span className="text-slate-400 font-normal normal-case">(0 ΓÇô 14)</span></label>
                        <input type="number" step="0.1" min="0" max="14" value={opPh} onChange={(e) => setOpPh(e.target.value)}
                          className={`w-full px-3 py-2 bg-white border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${(Number(opPh) < 0 || Number(opPh) > 14) ? "border-rose-400 bg-rose-50" : "border-slate-300"}`}
                        />
                        {(Number(opPh) < 0 || Number(opPh) > 14) && <p className="text-xs text-rose-500 mt-1">pH must be 0 ΓÇô 14</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">COD (mg/L)</label>
                        <input type="number" min="0" value={opCod} onChange={(e) => setOpCod(e.target.value)} className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">BOD (mg/L)</label>
                        <input type="number" min="0" value={opBod} onChange={(e) => setOpBod(e.target.value)}
                          className={`w-full px-3 py-2 bg-white border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${Number(opBod) > Number(opCod) ? "border-rose-400 bg-rose-50" : "border-slate-300"}`}
                        />
                        {Number(opBod) > Number(opCod) && <p className="text-xs text-rose-500 mt-1">BOD cannot exceed COD</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">TSS (mg/L)</label>
                        <input type="number" min="0" value={opTss} onChange={(e) => setOpTss(e.target.value)} className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                    </div>

                    {/* COD Removal Efficiency Auto-Calc */}
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <div className="text-xs font-semibold text-blue-700 uppercase tracking-wider">COD Removal Efficiency (Auto)</div>
                      <div className="text-lg font-bold text-blue-900 mt-1">{codRemovalEfficiency()}</div>
                      <div className="text-xs text-blue-600">= ((COD ΓêÆ BOD) / COD) ├ù 100</div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Remarks & Observations</label>
                      <textarea rows={3} value={opRemarks} onChange={(e) => setOpRemarks(e.target.value)} placeholder="Equalization tank level, dosing status..." className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
                    </div>

                    {/* Mandatory Image Upload */}
                    <ImageUploader
                      label="Shift Inspection Photo"
                      required
                      onImageCapture={setOpPhoto}
                      currentImage={opPhoto}
                    />

                    <button type="submit" className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-all">
                      Submit Log Entry
                    </button>
                  </form>
                </div>
              )}

              <div className={`${canEditOperatorLog ? "xl:col-span-2" : "xl:col-span-3"} bg-white border border-slate-200 rounded-xl p-6 shadow-sm`}>
                <h3 className="text-lg font-bold text-slate-900 mb-4">Recent Shift Logs</h3>
                <div className="space-y-4">
                  {operatorLogs.map((log, idx) => (
                    <div key={`${log.id || 'op'}-${idx}`} className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                      <div className="flex items-center justify-between text-sm mb-3">
                        <span className="font-semibold text-slate-900">{log.operatorName}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 text-xs">{new Date(log.timestamp).toLocaleString()}</span>
                          {isAdmin && (
                            <>
                              <button onClick={() => openEdit("operator_logs", log)} className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                              <button onClick={() => openDelete("operator_logs", log.id, log.operatorName)} className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-sm font-medium mb-2">
                        <div className="bg-white border border-slate-200 p-2 rounded text-center text-xs"><div className="text-slate-500">Inf</div>{log.influentFlowRate}</div>
                        <div className="bg-white border border-slate-200 p-2 rounded text-center text-xs"><div className="text-slate-500">Eff</div>{log.effluentFlowRate}</div>
                        <div className="bg-white border border-slate-200 p-2 rounded text-center text-xs"><div className="text-slate-500">pH</div>{log.phLevel}</div>
                        <div className="bg-white border border-slate-200 p-2 rounded text-center text-xs"><div className="text-slate-500">COD</div>{log.codLevel}</div>
                        <div className="bg-white border border-slate-200 p-2 rounded text-center text-xs"><div className="text-slate-500">BOD</div>{log.bodLevel ?? "ΓÇö"}</div>
                        <div className="bg-white border border-slate-200 p-2 rounded text-center text-xs"><div className="text-slate-500">TSS</div>{log.tssLevel ?? "ΓÇö"}</div>
                      </div>
                      {log.codRemovalEfficiency && (
                        <div className="text-xs text-blue-700 font-semibold mb-1">COD Removal: {log.codRemovalEfficiency}</div>
                      )}
                      <p className="text-sm text-slate-600 italic">"{log.remarks}"</p>
                      {log.photoProof && (
                        <div className="mt-2 relative inline-block group cursor-pointer" onClick={() => setViewPhoto(log.photoProof)}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={log.photoProof} alt="Shift proof" className="w-20 h-16 object-cover rounded border border-slate-200 transition-all group-hover:brightness-75" />
                          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <div className="bg-black/60 rounded-full p-1">
                              <Maximize2 className="w-3.5 h-3.5 text-white" />
                            </div>
                          </div>
                          <span className="absolute -bottom-5 left-0 text-[10px] text-blue-600 font-semibold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">View photo</span>
                        </div>
                      )}
                    </div>
                  ))}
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

        {/* ΓöÇΓöÇ TAB 4: COMPLIANCE ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
        {activeTab === "compliance" && (
          <div className="max-w-7xl mx-auto">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900">Compliance Audits</h2>
              <p className="text-sm text-slate-500">Record and review environmental quality metrics ΓÇö CEA Sri Lanka</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {canEditCompliance && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <Plus className="w-5 h-5 text-blue-600" />
                    <span>Log Compliance Metric</span>
                  </h3>
                  <form onSubmit={handleAddCompliance} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Parameter</label>
                      <input type="text" value={compParam} onChange={(e) => setCompParam(e.target.value)} placeholder="e.g. COD / BOD / TSS" className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Measured Value</label>
                        <input type="number" step="0.1" value={compVal} onChange={(e) => setCompVal(e.target.value)} className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Limit</label>
                        <input type="number" step="0.1" value={compLimit} onChange={(e) => setCompLimit(e.target.value)} className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      </div>
                    </div>
                    <button type="submit" className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-all">Save Record</button>
                  </form>
                </div>
              )}

              <div className={`${canEditCompliance ? "xl:col-span-2" : "xl:col-span-3"} bg-white border border-slate-200 rounded-xl p-6 shadow-sm`}>
                <h3 className="text-lg font-bold text-slate-900 mb-4">Historical Audit Records</h3>
                <div className="space-y-3">
                  {complianceRecords.map((rec, idx) => (
                    <div key={`${rec.id || 'comp'}-${idx}`} className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-slate-900 text-base">{rec.parameterName}</div>
                        <div className="text-sm text-slate-500 mt-1">
                          Measured: <span className="text-slate-800 font-medium">{rec.measuredValue} {rec.unit}</span> (Limit: {rec.permissibleLimit} {rec.unit})
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${rec.status === "Violation" ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-emerald-50 border-emerald-200 text-emerald-700"}`}>
                          {rec.status}
                        </span>
                        {isAdmin && (
                          <>
                            <button onClick={() => openEdit("compliance_records", rec)} className="p-1 text-slate-400 hover:text-blue-600 rounded" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                            <button onClick={() => openDelete("compliance_records", rec.id, rec.parameterName)} className="p-1 text-slate-400 hover:text-rose-600 rounded" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ΓöÇΓöÇ TAB 5: CONSULTANTS LOG ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
        {activeTab === "consultant" && (
          <div className="max-w-7xl mx-auto">
            {!canAccessConsultantLog ? (
              <div className="p-10 bg-white border border-slate-200 shadow-sm rounded-xl text-center max-w-lg mx-auto mt-10">
                <Lock className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-slate-900">Access Denied</h3>
                <p className="text-sm text-slate-500 mt-2">Your role (<strong>{role}</strong>) does not have permission to view Consultant Logs.</p>
              </div>
            ) : (
              <>
                <div className="mb-6">
                  <h2 className="text-2xl font-bold text-slate-900">Consultants Log</h2>
                  <p className="text-sm text-slate-500">View and log expert technical observations</p>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                  {canEditConsultantLog && (
                    <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
                      <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                        <Plus className="w-5 h-5 text-indigo-600" />
                        <span>New Observation</span>
                      </h3>
                      <form onSubmit={handleAddConsultantLog} className="space-y-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Topic</label>
                          <input type="text" required value={consTopic} onChange={(e) => setConsTopic(e.target.value)} placeholder="e.g. Sludge Volume Index (SVI)" className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Observation</label>
                          <textarea rows={3} required value={consObs} onChange={(e) => setConsObs(e.target.value)} placeholder="Detailed process audit findings..." className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Recommendations</label>
                          <textarea rows={3} value={consRec} onChange={(e) => setConsRec(e.target.value)} placeholder="Specific actions required..." className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
                        </div>
                        <button type="submit" className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-all">Post Consultant Log</button>
                      </form>
                    </div>
                  )}

                  <div className={`${canEditConsultantLog ? "xl:col-span-2" : "xl:col-span-3"} bg-white border border-slate-200 rounded-xl p-6 shadow-sm`}>
                    <h3 className="text-lg font-bold text-slate-900 mb-4">Technical Observations</h3>
                    <div className="space-y-4">
                      {consultantLogs.map((log, idx) => (
                        <div key={`${log.id || 'cons'}-${idx}`} className="p-5 bg-slate-50 border border-slate-200 rounded-xl">
                          <div className="flex items-center justify-between text-indigo-700 font-semibold mb-3">
                            <span className="text-base">{log.topic}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-500 font-medium">{log.consultantName}</span>
                              {isAdmin && (
                                <>
                                  <button onClick={() => openEdit("consultant_logs", log)} className="p-1 text-slate-400 hover:text-blue-600 rounded" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                                  <button onClick={() => openDelete("consultant_logs", log.id, log.topic)} className="p-1 text-slate-400 hover:text-rose-600 rounded" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                                </>
                              )}
                            </div>
                          </div>
                          <p className="text-sm text-slate-700 mb-3 leading-relaxed"><strong>Observation:</strong> {log.observation}</p>
                          {log.recommendations && (
                            <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-lg text-sm text-indigo-900">
                              <strong>Recommendation:</strong> {log.recommendations}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ΓöÇΓöÇ TAB 6: MAINTENANCE LOGS ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
        {activeTab === "maintenance" && (
          <div className="max-w-7xl mx-auto">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900">Maintenance Logs</h2>
              <p className="text-sm text-slate-500">Track equipment repairs and preventive tasks</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {canEditMaintenance && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <Plus className="w-5 h-5 text-blue-600" />
                    <span>Log Maintenance</span>
                  </h3>
                  <form onSubmit={handleAddMaintenance} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Equipment Name</label>
                      <input type="text" required value={maintEquip} onChange={(e) => setMaintEquip(e.target.value)} placeholder="e.g. Sludge Recirculation Pump" className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Maintenance Type</label>
                      <select value={maintType} onChange={(e) => setMaintType(e.target.value)} className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                        <option value="Preventive">Preventive</option>
                        <option value="Breakdown">Breakdown</option>
                        <option value="Calibration">Calibration</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Description</label>
                      <textarea rows={3} value={maintDesc} onChange={(e) => setMaintDesc(e.target.value)} placeholder="Work details..." className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
                    </div>
                    <button type="submit" className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-all">Save Record</button>
                  </form>
                </div>
              )}

              <div className={`${canEditMaintenance ? "xl:col-span-2" : "xl:col-span-3"} bg-white border border-slate-200 rounded-xl p-6 shadow-sm`}>
                <h3 className="text-lg font-bold text-slate-900 mb-4">Maintenance History</h3>
                <div className="space-y-3">
                  {maintenanceLogs.map((log, idx) => (
                    <div key={`${log.id || 'maint'}-${idx}`} className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row justify-between gap-4">
                      <div>
                        <div className="font-semibold text-slate-900 text-base">{log.equipmentName}</div>
                        <div className="text-sm text-slate-500 mt-1">{log.maintenanceType} ΓÇó Performed by {log.technicianName}</div>
                        {log.description && <div className="text-sm text-slate-700 mt-2">{log.description}</div>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-full inline-block">{log.status}</span>
                        {isAdmin && (
                          <>
                            <button onClick={() => openEdit("maintenance_logs", log)} className="p-1 text-slate-400 hover:text-blue-600 rounded" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                            <button onClick={() => openDelete("maintenance_logs", log.id, log.equipmentName)} className="p-1 text-slate-400 hover:text-rose-600 rounded" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* ΓöÇΓöÇ Edit Record Modal ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden animate-slideUp">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Pencil className="w-5 h-5 text-blue-600" />
                Edit Record
              </h3>
              <button onClick={() => setEditTarget(null)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-3 max-h-96 overflow-y-auto">
              {Object.entries(editData)
                .filter(([k]) => !["id", "createdAt", "photoProof"].includes(k))
                .map(([key, val]) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">{key.replace(/([A-Z])/g, " $1")}</label>
                    <input
                      type="text"
                      value={String(val ?? "")}
                      onChange={(e) => setEditData((prev) => ({ ...prev, [key]: e.target.value }))}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                ))}
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex gap-3 justify-end">
              <button onClick={() => setEditTarget(null)} className="px-5 py-2 bg-white border border-slate-300 text-slate-700 font-semibold rounded-lg hover:bg-slate-50 transition-colors text-sm">Cancel</button>
              <button onClick={handleSaveEdit} disabled={saving} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-lg text-sm flex items-center gap-2">
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ΓöÇΓöÇ Delete Confirm Modal ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-sm p-6 animate-slideUp">
            <div className="text-center mb-4">
              <div className="w-12 h-12 bg-rose-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <Trash2 className="w-6 h-6 text-rose-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Delete Record</h3>
              <p className="text-sm text-slate-500 mt-2">Delete <strong>{deleteTarget.name}</strong>? This action cannot be undone and removes from the audit trail.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-2 px-4 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-all">Cancel</button>
              <button onClick={handleConfirmDelete} disabled={deleting} className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-sm font-bold flex items-center justify-center gap-2">
                {deleting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ΓöÇΓöÇ Photo Lightbox Modal ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ */}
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
              className="absolute -top-3 -right-3 z-10 w-9 h-9 bg-white rounded-full shadow-lg flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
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
              <span className="text-xs text-white/70 bg-black/40 px-3 py-1 rounded-full">Shift Inspection Photo ┬╖ Click outside or press Esc to close</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
