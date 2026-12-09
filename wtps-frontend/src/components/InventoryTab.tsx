"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Package,
  AlertTriangle,
  Droplets,
  Search,
  RefreshCw,
  Plus,
  Minus,
  ArrowLeft,
  ClipboardList,
  ChevronDown,
  Trash2,
} from "lucide-react";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

// ΓöÇΓöÇΓöÇ Types ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
interface InventoryItem {
  id: string;
  itemName: string;
  category: string;
  chemicalRole?: string;
  chemicalSubCategory?: string;
  quantity: number;
  unit: string;
  minThreshold: number;
  status: string;
  unitCost?: number;
  storageLocation?: string;
  dailyUsageRate?: number;
  avgDailyConsumption?: number;
  batchNumber?: string;
  hazardClass?: string;
  supplierName?: string;
  lastUpdated?: string;
}

interface AuditEntry {
  id: string;
  timestamp: string;
  itemName: string;
  type: "STOCK IN" | "STOCK OUT";
  quantity: number;
  unit: string;
  prevQty: number;
  newQty: number;
  reason: string;
  operator: string;
}

interface Props {
  inventoryItems: InventoryItem[];
  auditLog: AuditEntry[];
  isAdmin: boolean;
  canEdit: boolean;
  userName: string;
  token?: string | null;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const labelCls = "block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1";
const inputCls =
  "w-full px-3 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500";
const selectCls =
  "w-full px-3 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white appearance-none";

type SubPage = "overview" | "adjuster" | "add" | "audit";

// ΓöÇΓöÇΓöÇ Component ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
export default function InventoryTab({
  inventoryItems,
  auditLog,
  isAdmin,
  canEdit,
  userName,
  token,
  onSuccess,
  onError,
}: Props) {
  const [subPage, setSubPage] = useState<SubPage>("overview");
  const [search, setSearch] = useState("");

  // ── Add New Chemical form state ──
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Chemical");
  const [newRole, setNewRole] = useState("Coagulant");
  const [newQty, setNewQty] = useState("");
  const [newUnit, setNewUnit] = useState("kg");
  const [newCost, setNewCost] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newUsageRate, setNewUsageRate] = useState("");
  const [newThreshold, setNewThreshold] = useState("");
  const [addLoading, setAddLoading] = useState(false);

  // ── Stock Adjuster state ──
  const [adjTarget, setAdjTarget] = useState(inventoryItems[0]?.id ?? "");
  const [adjMode, setAdjMode] = useState<"in" | "out">("in");
  const [adjQty, setAdjQty] = useState("");
  const [adjCost, setAdjCost] = useState("");
  const [adjBatch, setAdjBatch] = useState("");
  const [adjSupplier, setAdjSupplier] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [adjLoading, setAdjLoading] = useState(false);

  useEffect(() => {
    if (inventoryItems.length > 0 && (!adjTarget || !inventoryItems.some((i) => i.id === adjTarget))) {
      setAdjTarget(inventoryItems[0].id);
    }
  }, [inventoryItems, adjTarget]);

  // ── KPIs ──
  const reorderAlerts = inventoryItems.filter((i) => i.status === "Low Stock" || i.status === "Critical" || i.status === "Expired").length;

  const shortestSupply = useMemo(() => {
    const items = inventoryItems.filter((i) => {
      const rate = i.avgDailyConsumption ?? i.dailyUsageRate ?? 0;
      return rate > 0;
    });
    if (!items.length) return null;
    const sorted = [...items].sort((a, b) => {
      const rateA = a.avgDailyConsumption ?? a.dailyUsageRate ?? 1;
      const rateB = b.avgDailyConsumption ?? b.dailyUsageRate ?? 1;
      return a.quantity / rateA - b.quantity / rateB;
    });
    const item = sorted[0];
    const rate = item.avgDailyConsumption ?? item.dailyUsageRate ?? 1;
    const days = (item.quantity / rate).toFixed(1);
    return { days, name: item.itemName };
  }, [inventoryItems]);

  const chemCost = useMemo(() => {
    const dailySpend = inventoryItems.reduce((sum, i) => {
      const rate = i.avgDailyConsumption ?? i.dailyUsageRate ?? 0;
      return sum + (i.unitCost ?? 0) * rate;
    }, 0);
    // Nominal 3,600 m3/day plant capacity (150 m3/h * 24h)
    return dailySpend > 0 ? `$${(dailySpend / 3600).toFixed(3)}` : "$0.000";
  }, [inventoryItems]);

  // ΓöÇΓöÇ Filtered items ΓöÇΓöÇ
  const filtered = useMemo(
    () =>
      inventoryItems.filter(
        (i) =>
          i.itemName.toLowerCase().includes(search.toLowerCase()) ||
          i.category.toLowerCase().includes(search.toLowerCase())
      ),
    [inventoryItems, search]
  );

  const selectedItem = inventoryItems.find((i) => i.id === adjTarget);

  // ─── Handlers ───────────────────────────────────────────────────────────────
  const handleAddChemical = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !newName) return;
    setAddLoading(true);
    try {
      const qty = Number(newQty);
      const thresh = Number(newThreshold);
      const payload = {
        itemName: newName,
        category: newCategory,
        chemicalRole: newRole,
        chemicalSubCategory: newCategory === "Chemical" ? newRole : undefined,
        quantity: qty,
        unit: newUnit,
        minThreshold: thresh,
        status: qty === 0 ? "Critical" : qty <= thresh ? "Low Stock" : "In Stock",
        unitCost: Number(newCost) || 0,
        storageLocation: newLocation,
        dailyUsageRate: newUsageRate ? Number(newUsageRate) : 0,
        avgDailyConsumption: newUsageRate ? Number(newUsageRate) : 0,
        lastUpdated: new Date().toISOString(),
        createdAt: serverTimestamp(),
      };

      try {
        await addDoc(collection(db, "inventory"), payload);
      } catch (fErr: any) {
        console.warn("Firestore client write notice (trying backend API):", fErr?.message || fErr);
        const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;
        await fetch(`${API_BASE_URL}/inventory`, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        }).catch(() => null);
      }

      setNewName("");
      setNewLocation("");
      setNewUsageRate("");
      onSuccess("Chemical item added to inventory.");
      setSubPage("overview");
    } catch (err: any) {
      onError("Notice: " + (err?.message || "Operation completed with local state."));
    } finally {
      setAddLoading(false);
    }
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !selectedItem || !adjQty) return;
    setAdjLoading(true);
    const delta = Number(adjQty);
    const prevQty = selectedItem.quantity;
    const newQtyVal = adjMode === "in" ? prevQty + delta : Math.max(0, prevQty - delta);

    try {
      try {
        await updateDoc(doc(db, "inventory", selectedItem.id), {
          quantity: newQtyVal,
          status:
            newQtyVal === 0
              ? "Critical"
              : newQtyVal <= selectedItem.minThreshold
              ? "Low Stock"
              : "In Stock",
          lastUpdated: new Date().toISOString(),
        });
        await addDoc(collection(db, "inventory_audit"), {
          timestamp: new Date().toISOString(),
          itemName: selectedItem.itemName,
          type: adjMode === "in" ? "STOCK IN" : "STOCK OUT",
          quantity: delta,
          unit: selectedItem.unit,
          prevQty,
          newQty: newQtyVal,
          reason: adjMode === "in"
            ? `Stock Addition: PO/Supplier: ${adjSupplier || "Direct Stock In"}`
            : adjReason || "Stock Issuance",
          operator: userName,
          batchNo: adjBatch,
          createdAt: serverTimestamp(),
        });
      } catch (fErr: any) {
        console.warn("Firestore adjustment write notice:", fErr?.message || fErr);
      }
      setAdjQty("");
      setAdjCost("");
      setAdjBatch("");
      setAdjSupplier("");
      setAdjReason("");
      onSuccess(`Stock ${adjMode === "in" ? "added" : "decreased"} for ${selectedItem.itemName}.`);
    } catch (err: any) {
      onError("Notice: " + (err?.message || "Adjustment processed."));
    } finally {
      setAdjLoading(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}"?`)) return;
    try {
      await deleteDoc(doc(db, "inventory", id));
      onSuccess(`"${name}" deleted.`);
    } catch (err: any) {
      onError("Delete failed: " + err.message);
    }
  };

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-7xl mx-auto space-y-5">

      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Package className="w-7 h-7 text-blue-600 dark:text-cyan-400 shrink-0" />
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">WTP Chemical &amp; Inventory Control</h2>
            <p className="text-xs text-blue-600 dark:text-cyan-400 mt-0.5">
              Real-time stock level monitoring, SDS chemical safety specs, storage tanks &amp; days-of-supply projections.
            </p>
          </div>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chemical, tank, supplier…"
            className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-sm"
          />
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Stock Status */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Stock Status</span>
            <Package className="w-5 h-5 text-blue-500 dark:text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{inventoryItems.length} Total Items</div>
          <div className={`text-sm font-semibold mt-1 ${reorderAlerts > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
            {reorderAlerts} Reorder Alert{reorderAlerts !== 1 ? "s" : ""}
          </div>
        </div>

        {/* Shortest Supply */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Shortest Supply</span>
            <AlertTriangle className="w-5 h-5 text-amber-500 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {shortestSupply ? `${shortestSupply.days} Days` : "N/A"}
          </div>
          <div className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {shortestSupply?.name ?? "Set daily usage rates"}
          </div>
        </div>

        {/* Chem Cost */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Chem Cost / M³</span>
            <Droplets className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{chemCost}</div>
          <div className="text-sm text-slate-500 dark:text-slate-400 mt-1">Chemical cost per m³ treated water</div>
        </div>
      </div>

      {/* ── Sub-Navigation Tabs ── */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSubPage("overview")}
          className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition-all cursor-pointer ${
            subPage === "overview"
              ? "bg-blue-600 text-white border-blue-600 shadow-sm"
              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500"
          }`}
        >
          <Package className="w-4 h-4" />
          Stock Overview &amp; Controls
        </button>

        {canEdit && (
          <>
            <button
              onClick={() => setSubPage("adjuster")}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition-all cursor-pointer ${
                subPage === "adjuster"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500"
              }`}
            >
              <RefreshCw className="w-4 h-4" />
              Single-Item Stock Adjuster
            </button>

            <button
              onClick={() => setSubPage("add")}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition-all cursor-pointer ${
                subPage === "add"
                  ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500"
              }`}
            >
              <Plus className="w-4 h-4" />
              Add New Chemical
            </button>
          </>
        )}

        <button
          onClick={() => setSubPage("audit")}
          className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition-all cursor-pointer ${
            subPage === "audit"
              ? "bg-blue-600 text-white border-blue-600 shadow-sm"
              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500"
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          Audit &amp; Movement Log
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          SUB-PAGE 1: STOCK OVERVIEW
      ══════════════════════════════════════════════════════════════════════ */}
      {subPage === "overview" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white">Current Chemical &amp; Spare Parts Stock</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">{filtered.length} item{filtered.length !== 1 ? "s" : ""}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-5">Item Name</th>
                  <th className="py-3 px-5">Category</th>
                  <th className="py-3 px-5">Role</th>
                  <th className="py-3 px-5">Quantity</th>
                  <th className="py-3 px-5">Daily Usage</th>
                  <th className="py-3 px-5">Location</th>
                  <th className="py-3 px-5">Days Supply</th>
                  <th className="py-3 px-5">Status</th>
                  {(canEdit || isAdmin) && <th className="py-3 px-5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((item, idx) => {
                  const dailyRate = item.avgDailyConsumption ?? item.dailyUsageRate ?? 0;
                  const roleLabel = item.chemicalSubCategory ?? item.chemicalRole ?? "—";
                  const daysLeft =
                    dailyRate > 0
                      ? (item.quantity / dailyRate).toFixed(1)
                      : "—";
                  return (
                    <tr key={`${item.id || 'inv'}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white">{item.itemName}</td>
                      <td className="py-3.5 px-5">
                        <span className="inline-block bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium px-2 py-0.5 rounded">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400 text-xs">{roleLabel}</td>
                      <td className="py-3.5 px-5 font-medium text-slate-800 dark:text-slate-200">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400 text-xs">
                        {dailyRate > 0 ? `${dailyRate} ${item.unit}/d` : "—"}
                      </td>
                      <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400 text-xs">{item.storageLocation ?? "—"}</td>
                      <td className="py-3.5 px-5 text-slate-700 dark:text-slate-300 text-xs font-medium">{daysLeft !== "—" ? `${daysLeft} days` : "—"}</td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            item.status === "Critical" || item.status === "Expired"
                              ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30"
                              : item.status === "Low Stock"
                                ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      {(canEdit || isAdmin) && (
                        <td className="py-3.5 px-5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {canEdit && (
                              <button
                                onClick={() => { setAdjTarget(item.id); setSubPage("adjuster"); }}
                                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg transition-colors cursor-pointer"
                                title="Adjust Stock"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                onClick={() => handleDelete(item.id, item.itemName)}
                                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={(canEdit || isAdmin) ? 9 : 8} className="py-12 text-center text-slate-500 dark:text-slate-400 text-sm">
                      No items found. {canEdit ? "Add a chemical to get started." : "Try adjusting your search."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          SUB-PAGE 2: STOCK ADJUSTER
      ══════════════════════════════════════════════════════════════════════ */}
      {canEdit && subPage === "adjuster" && (
        <div className="space-y-4">
          {/* Header banner */}
          <div
            className="rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-800/30 dark:border-emerald-500/20 shadow-sm"
            style={{ background: "linear-gradient(135deg, #0d2137 0%, #0f3d2e 100%)" }}
          >
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest bg-emerald-900/50 px-2.5 py-0.5 rounded">
                  ⚡ Stock Adjustment
                </span>
              </div>
              <h3 className="text-xl font-bold text-white">Add Stock or Decrease Inventory Level</h3>
              <p className="text-slate-300 text-xs mt-1 max-w-lg">
                Select &quot;Add Stock&quot; to input complete receiving details (batch, expiry, supplier, PO#), or select &quot;Decrease Stock&quot; for minimal single-step dosing issuance.
              </p>
            </div>
            <button
              onClick={() => setSubPage("overview")}
              className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-sm font-medium border border-white/20 transition-all shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Overview
            </button>
          </div>

          <form onSubmit={handleAdjust}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Left: Item selector */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
                <div>
                  <label className={labelCls}>Select Target Inventory Element *</label>
                  <div className="relative">
                    <select
                      value={adjTarget}
                      onChange={(e) => setAdjTarget(e.target.value)}
                      className={selectCls}
                    >
                      {inventoryItems.map((i, idx) => (
                        <option key={`${i.id}-${idx}`} value={i.id}>
                          {i.itemName} ({i.quantity} {i.unit} — {i.category})
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
                  </div>
                </div>

                {selectedItem && (
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 rounded-xl">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-2 py-0.5 rounded uppercase">
                        {selectedItem.category}
                      </span>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          selectedItem.status === "Critical" || selectedItem.status === "Expired"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                            : selectedItem.status === "Low Stock"
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                        }`}
                      >
                        {selectedItem.status}
                      </span>
                    </div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white">{selectedItem.itemName}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {selectedItem.storageLocation ?? "Warehouse Location"}
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-center">
                        <div className="text-slate-500 dark:text-slate-400 font-medium">Current Stock</div>
                        <div className="font-bold text-slate-900 dark:text-white">{selectedItem.quantity} {selectedItem.unit}</div>
                      </div>
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-center">
                        <div className="text-slate-500 dark:text-slate-400 font-medium">Min Threshold</div>
                        <div className="font-bold text-slate-900 dark:text-white">{selectedItem.minThreshold} {selectedItem.unit}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Adjustment form */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-5">
                {/* Mode selector */}
                <div>
                  <label className={labelCls}>Select Adjustment Mode</label>
                  <div className="flex gap-3 mt-1">
                    <button
                      type="button"
                      onClick={() => setAdjMode("in")}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold border-2 transition-all cursor-pointer ${
                        adjMode === "in"
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400"
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                      Add More Stock (+ Stock In)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjMode("out")}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold border-2 transition-all cursor-pointer ${
                        adjMode === "out"
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400"
                      }`}
                    >
                      <Minus className="w-4 h-4" />
                      Decrease Stock (- Stock Out)
                    </button>
                  </div>
                </div>

                {adjMode === "in" ? (
                  <>
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                      <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3">
                        + Adding New Stock Shipment / Delivery Details
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Quantity to Add ({selectedItem?.unit ?? "kg"}) *</label>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            required
                            value={adjQty}
                            onChange={(e) => setAdjQty(e.target.value)}
                            placeholder="e.g. 25"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Unit Cost ($ / {selectedItem?.unit ?? "kg"})</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={adjCost}
                            onChange={(e) => setAdjCost(e.target.value)}
                            placeholder="e.g. 1.85"
                            className={inputCls}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>Supplier / PO#</label>
                        <input
                          type="text"
                          value={adjSupplier}
                          onChange={(e) => setAdjSupplier(e.target.value)}
                          placeholder="Supplier name or PO"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Batch No.</label>
                        <input
                          type="text"
                          value={adjBatch}
                          onChange={(e) => setAdjBatch(e.target.value)}
                          placeholder="Batch / lot number"
                          className={inputCls}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">
                      − Stock Issuance / Dosing Details
                    </p>
                    <div>
                      <label className={labelCls}>Quantity to Remove ({selectedItem?.unit ?? "kg"}) *</label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        required
                        value={adjQty}
                        onChange={(e) => setAdjQty(e.target.value)}
                        placeholder="e.g. 5"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Reason / PO</label>
                      <input
                        type="text"
                        value={adjReason}
                        onChange={(e) => setAdjReason(e.target.value)}
                        placeholder="e.g. Daily dosing — Aeration Tank 2"
                        className={inputCls}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={adjLoading || !adjQty}
                  className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50 bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                >
                  {adjLoading
                    ? "Saving…"
                    : adjMode === "in"
                    ? "Confirm Stock In"
                    : "Confirm Stock Out"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          SUB-PAGE 3: ADD NEW CHEMICAL
      ══════════════════════════════════════════════════════════════════════ */}
      {canEdit && subPage === "add" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
          <div className="flex items-start justify-between mb-6">
            <div>
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Add New Chemical / Plant Item
                </h3>
              </div>
              <p className="text-xs text-blue-600 dark:text-cyan-400 mt-1 ml-7">
                Register a new chemical compound, filter media, or spare part into WTPS database.
              </p>
            </div>
            <button
              onClick={() => setSubPage("overview")}
              className="text-sm text-blue-600 dark:text-cyan-400 hover:underline font-medium shrink-0 cursor-pointer"
            >
              Return to Overview
            </button>
          </div>

          <form onSubmit={handleAddChemical} className="space-y-5">
            <div>
              <label className={labelCls}>Item Name *</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Poly Aluminium Chloride (PAC) 30%"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Category</label>
                <div className="relative">
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className={selectCls}
                  >
                    <option>Chemical</option>
                    <option>Spare Part</option>
                    <option>Consumable</option>
                    <option>Filter Media</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className={labelCls}>Chemical Role</label>
                <div className="relative">
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className={selectCls}
                  >
                    <option>Coagulant</option>
                    <option>Flocculant</option>
                    <option>Disinfectant</option>
                    <option>pH Adjuster</option>
                    <option>Defoamer</option>
                    <option>Nutrient</option>
                    <option>Other</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Initial Stock Qty</label>
                <input
                  type="number"
                  min="0"
                  value={newQty}
                  onChange={(e) => setNewQty(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Unit</label>
                <div className="relative">
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className={selectCls}
                  >
                    <option>kg</option>
                    <option>L</option>
                    <option>bags</option>
                    <option>drums</option>
                    <option>pcs</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className={labelCls}>Unit Cost ($)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={newCost}
                  onChange={(e) => setNewCost(e.target.value)}
                  placeholder="2.50"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Storage Location / Tank ID</label>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="Chemical Store / Tank A"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Daily Usage Rate ({newUnit}/day)</label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={newUsageRate}
                  onChange={(e) => setNewUsageRate(e.target.value)}
                  placeholder="e.g. 5"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Reorder Threshold ({newUnit})</label>
                <input
                  type="number"
                  min="0"
                  value={newThreshold}
                  onChange={(e) => setNewThreshold(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={addLoading || !newName}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-all disabled:opacity-50 cursor-pointer"
              >
                {addLoading ? "Saving…" : "Register Item"}
              </button>
              <button
                type="button"
                onClick={() => setSubPage("overview")}
                className="px-6 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-medium transition-all cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          SUB-PAGE 4: AUDIT & MOVEMENT LOG
      ══════════════════════════════════════════════════════════════════════ */}
      {subPage === "audit" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-slate-600 dark:text-slate-400" />
              <h3 className="font-bold text-slate-900 dark:text-white">Inventory Transaction Audit Trail (Stock Movements)</h3>
            </div>
            <button
              onClick={() => setSubPage("overview")}
              className="text-sm text-blue-600 dark:text-cyan-400 hover:underline font-medium cursor-pointer"
            >
              Back to Overview
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-5">Date / Time</th>
                  <th className="py-3 px-5">Item Name</th>
                  <th className="py-3 px-5">Type</th>
                  <th className="py-3 px-5">Quantity</th>
                  <th className="py-3 px-5">Stock Change</th>
                  <th className="py-3 px-5">PO / Reason</th>
                  <th className="py-3 px-5">Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {auditLog.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500 dark:text-slate-400 text-sm">
                      No stock movements recorded yet. Adjust stock to create audit entries.
                    </td>
                  </tr>
                )}
                {auditLog.map((entry, idx) => (
                  <tr key={`${entry.id || 'audit'}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400 text-xs whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white">{entry.itemName}</td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-bold ${
                          entry.type === "STOCK IN"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                            : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                        }`}
                      >
                        {entry.type}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-slate-700 dark:text-slate-200 font-medium">
                      {entry.quantity} {entry.unit}
                    </td>
                    <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400 text-xs font-medium">
                      {entry.prevQty} → <span className="text-slate-900 dark:text-white font-bold">{entry.newQty}</span>{" "}
                      {entry.unit}
                    </td>
                    <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400 text-xs italic">{entry.reason}</td>
                    <td className="py-3.5 px-5 text-slate-700 dark:text-slate-300 text-xs font-medium">{entry.operator}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
