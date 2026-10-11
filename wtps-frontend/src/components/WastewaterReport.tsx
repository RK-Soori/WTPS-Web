"use client";

import React, { useRef } from "react";
import html2canvas from "html2canvas-pro";
import jsPDF from "jspdf";
import { Download, Printer, X, CheckCircle2, ShieldCheck, Droplets, Activity, FlaskConical, AlertTriangle } from "lucide-react";

interface WastewaterReportProps {
  user?: any;
  operatorLogs?: any[];
  inventoryItems?: any[];
  complianceRecords?: any[];
  maintenanceLogs?: any[];
  onClose?: () => void;
}

export default function WastewaterReport({
  user,
  operatorLogs = [],
  inventoryItems = [],
  complianceRecords = [],
  maintenanceLogs = [],
  onClose,
}: WastewaterReportProps) {
  const reportRef = useRef<HTMLDivElement>(null);

  // â”€â”€ Date / Period â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const now = new Date();
  const generatedDateStr =
    now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) +
    " " +
    now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const reportId = `RPT-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}-001`;
  const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const fmtDate = (d: Date) =>
    d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const reportingPeriod = `${fmtDate(periodStart)} - ${fmtDate(periodEnd)}`;

  // â”€â”€ Operator Log Derived Metrics â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const realLogs = operatorLogs.filter((l) => l.influentFlowRate !== undefined);

  const totalInfluent = realLogs.reduce((s, l) => s + (Number(l.influentFlowRate) || 0), 0);
  const totalEffluent = realLogs.reduce((s, l) => s + (Number(l.effluentFlowRate) || 0), 0);
  const avgInfluent = realLogs.length > 0 ? Math.round(totalInfluent / realLogs.length) : 0;
  const avgEffluent = realLogs.length > 0 ? Math.round(totalEffluent / realLogs.length) : 0;

  const avgOf = (field: string) => {
    const vals = realLogs.map((l) => Number(l[field])).filter((v) => !isNaN(v) && v > 0);
    return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  const avgPh = avgOf("phLevel");
  const avgBod = avgOf("bodLevel");
  const avgCod = avgOf("codLevel");
  const avgTss = avgOf("tssLevel");

  const codRemovalVals = realLogs
    .map((l) => parseFloat(l.codRemovalEfficiency))
    .filter((v) => !isNaN(v));
  const avgCodRemoval =
    codRemovalVals.length > 0
      ? (codRemovalVals.reduce((a, b) => a + b, 0) / codRemovalVals.length).toFixed(2)
      : avgCod !== null && avgBod !== null && avgCod > 0
      ? (((avgCod - (avgBod ?? 0)) / avgCod) * 100).toFixed(2)
      : "N/A";

  // â”€â”€ Compliance â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const phCompliant = avgPh !== null ? avgPh >= 6.0 && avgPh <= 9.0 : true;
  const bodCompliant = avgBod !== null ? avgBod <= 30 : true;
  const codCompliant = avgCod !== null ? avgCod <= 150 : true;
  const tssCompliant = avgTss !== null ? avgTss <= 30 : true;
  const violations = complianceRecords.filter((r) => r.status === "Violation");
  const overallCompliant =
    violations.length === 0 && phCompliant && bodCompliant && codCompliant && tssCompliant;

  // â”€â”€ Maintenance â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const completedMaint = maintenanceLogs.filter((m) => m.status === "Completed").length;
  const pendingMaint = maintenanceLogs.filter((m) => m.status !== "Completed").length;
  const breakdownMaint = maintenanceLogs.filter((m) => m.maintenanceType === "Breakdown").length;
  const equipMap: Record<string, number> = {};
  maintenanceLogs.forEach((m) => {
    const name = m.equipmentName || "Unknown";
    equipMap[name] = (equipMap[name] || 0) + 1;
  });
  const topEquipment = Object.entries(equipMap).sort((a, b) => b[1] - a[1]).slice(0, 4);

  // â”€â”€ SVG Chart from real logs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const chartLogs = [...realLogs].reverse().slice(0, 10);
  const maxVal = Math.max(...chartLogs.map((l) => Number(l.influentFlowRate) || 1), 1);
  const svgPoints = (field: string) =>
    chartLogs
      .map((l, i) => {
        const x = 35 + (i / Math.max(chartLogs.length - 1, 1)) * 275;
        const y = 100 - ((Number(l[field]) || 0) / maxVal) * 80;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  const xLabels = chartLogs
    .filter((_, i) => i === 0 || i === Math.floor(chartLogs.length / 2) || i === chartLogs.length - 1)
    .map((l, _, arr) => {
      const origIdx = chartLogs.indexOf(l);
      const x = 35 + (origIdx / Math.max(chartLogs.length - 1, 1)) * 275;
      const d = new Date(l.timestamp || Date.now());
      return { x: x.toFixed(1), label: `${d.getDate()} ${d.toLocaleString("default", { month: "short" })}` };
    });

  // â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const fmt = (v: number | null, dec = 2) => (v !== null ? v.toFixed(dec) : "N/A");
  const fmtFlow = (v: number) =>
    v > 0 ? v.toLocaleString("en-US", { maximumFractionDigits: 1 }) : "0";
  const statusBadge = (ok: boolean) =>
    ok ? (
      <span style={{ color: "#16a34a", fontWeight: 700 }}>COMPLIANT</span>
    ) : (
      <span style={{ color: "#dc2626", fontWeight: 700 }}>VIOLATION</span>
    );

  const [isDownloading, setIsDownloading] = React.useState(false);

  // â”€â”€ Action Handlers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    if (!reportRef.current) return;
    setIsDownloading(true);
    try {
      const element = reportRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        windowWidth: 1200,
        onclone: (clonedDoc) => {
          const clonedReport = clonedDoc.getElementById("wtps-print-report");
          if (clonedReport) {
            clonedReport.style.backgroundColor = "#ffffff";
            clonedReport.style.color = "#0f172a";
          }
        },
      });

      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      pdf.addImage(imgData, "PNG", 0, 0, imgWidth, imgHeight);

      // Save PDF file to disk
      const filename = `WTPS_Management_Report_${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}.pdf`;
      pdf.save(filename);
    } catch (err) {
      console.error("Failed to generate PDF download:", err);
      // Fallback to native print
      window.print();
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-start overflow-y-auto p-4 md:p-6 report-modal-overlay">
      {/* Modal Control Bar */}
      <div className="no-print w-full max-w-[820px] bg-slate-900 text-white rounded-t-xl p-4 flex items-center justify-between shadow-2xl border-b border-slate-700">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <div>
            <h2 className="text-base font-bold tracking-tight text-white">Management PDF Report Preview</h2>
            <p className="text-xs text-slate-400">CEA Compliant Plant Executive Summary â€” Live Data</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleDownloadPDF} disabled={isDownloading} className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold shadow transition-all cursor-pointer">
            <Download className="w-4 h-4" />
            <span>{isDownloading ? "Generating PDF..." : "Download PDF File"}</span>
          </button>
          <button onClick={handlePrint} className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow transition-all cursor-pointer">
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
          {onClose && (
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-all cursor-pointer ml-2">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Printable Report Container */}
      <div
        id="wtps-print-report"
        ref={reportRef}
        className="w-full max-w-[820px] bg-white text-slate-900 p-6 md:p-8 rounded-b-xl shadow-2xl print-only-container"
        style={{ fontFamily: "Arial, Helvetica, sans-serif", color: "#0f172a", boxSizing: "border-box" }}
      >
        {/* HEADER */}
        <div className="flex items-start justify-between border-b-2 border-slate-200 pb-4 mb-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-teal-500 to-blue-700 flex items-center justify-center text-white shadow-md border-2 border-teal-200">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-[#0a3663] uppercase">Wastewater Treatment Plant</h1>
              <p className="text-sm font-bold text-slate-500 uppercase tracking-wide">Management Report</p>
            </div>
          </div>
          <div className="text-right">
            <div className="inline-block bg-[#0a3663] text-white text-xs font-bold px-3 py-1.5 rounded shadow-sm tracking-wide mb-1">
              REPORT ID: {reportId}
            </div>
          </div>
        </div>

        {/* METADATA GRID */}
        <div className="border border-slate-300 rounded-md p-3 mb-4 bg-slate-50 text-[11px] leading-relaxed">
          <div className="grid grid-cols-3 gap-x-4 gap-y-1">
            <div><span className="font-bold text-slate-700">Plant Name</span> : Central WWTP - Plant 01</div>
            <div><span className="font-bold text-slate-700">Report Type</span> : Monthly Report</div>
            <div><span className="font-bold text-slate-700">Generated Date</span> : {generatedDateStr}</div>
            <div><span className="font-bold text-slate-700">Plant ID</span> : PLANT001</div>
            <div><span className="font-bold text-slate-700">Reporting Period</span> : {reportingPeriod}</div>
            <div><span className="font-bold text-slate-700">Version</span> : 1.0</div>
            <div><span className="font-bold text-slate-700">Location</span> : Colombo, Sri Lanka</div>
            <div><span className="font-bold text-slate-700">Generated By</span> : {user?.name || "â€”"} ({user?.role || "â€”"})</div>
            <div><span className="font-bold text-slate-700">Operator Log Entries</span> : {realLogs.length}</div>
          </div>
        </div>

        {/* EXECUTIVE SUMMARY HEADER */}
        <div className="bg-[#0a3663] text-white text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-t-md mb-2">
          Executive Summary
        </div>

        {/* 5 KPI CARDS */}
        <div className="grid grid-cols-5 gap-2 mb-4">
          <div className="border border-slate-300 rounded-md p-2 bg-slate-50 flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0"><Droplets className="w-4 h-4" /></div>
            <div>
              <div className="text-[9px] font-bold text-slate-500 uppercase">Avg Influent</div>
              <div className="text-xs font-extrabold text-slate-900">{fmtFlow(avgInfluent)} mÂ³/h</div>
              <div className="text-[9px] text-slate-500">{realLogs.length} entries</div>
            </div>
          </div>
          <div className="border border-slate-300 rounded-md p-2 bg-slate-50 flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0"><Droplets className="w-4 h-4" /></div>
            <div>
              <div className="text-[9px] font-bold text-slate-500 uppercase">Avg Effluent</div>
              <div className="text-xs font-extrabold text-slate-900">{fmtFlow(avgEffluent)} mÂ³/h</div>
              <div className="text-[9px] text-slate-500">{realLogs.length} entries</div>
            </div>
          </div>
          <div className="border border-slate-300 rounded-md p-2 bg-amber-50/50 border-amber-200 flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0"><ShieldCheck className="w-4 h-4" /></div>
            <div>
              <div className="text-[9px] font-bold text-slate-500 uppercase">Compliance</div>
              <div className={`text-xs font-extrabold ${overallCompliant ? "text-emerald-600" : "text-rose-600"}`}>
                {overallCompliant ? "COMPLIANT" : "VIOLATION"}
              </div>
              <div className="text-[9px] text-slate-500">{violations.length} violation(s)</div>
            </div>
          </div>
          <div className="border border-slate-300 rounded-md p-2 bg-purple-50/50 border-purple-200 flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center shrink-0"><FlaskConical className="w-4 h-4" /></div>
            <div>
              <div className="text-[9px] font-bold text-slate-500 uppercase">Inventory Items</div>
              <div className="text-xs font-extrabold text-slate-900">{inventoryItems.length} items</div>
              <div className="text-[9px] text-slate-500">{inventoryItems.filter(i => i.status === "Low Stock").length} low stock</div>
            </div>
          </div>
          <div className="border border-slate-300 rounded-md p-2 bg-teal-50/50 border-teal-200 flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-600 flex items-center justify-center shrink-0"><Activity className="w-4 h-4" /></div>
            <div>
              <div className="text-[9px] font-bold text-slate-500 uppercase">COD Removal</div>
              <div className="text-xs font-extrabold text-slate-900">{avgCodRemoval}{avgCodRemoval !== "N/A" ? "%" : ""}</div>
              <div className="text-[9px] text-slate-500">avg efficiency</div>
            </div>
          </div>
        </div>

        {/* ROW 1: FLOW SUMMARY & CHART */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {/* Flow Summary Table */}
          <div className="border border-slate-300 rounded-md overflow-hidden flex flex-col">
            <div className="bg-[#0a3663] text-white text-[11px] font-bold uppercase tracking-wider px-3 py-1">1. Flow Summary</div>
            <table className="w-full text-[10px] border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                  <th className="p-1.5 text-left border-r border-slate-300">Description</th>
                  <th className="p-1.5 text-center border-r border-slate-300">Total (All Entries)</th>
                  <th className="p-1.5 text-center">Per Entry Avg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="p-1.5 font-medium border-r border-slate-200">Influent Flow Rate</td>
                  <td className="p-1.5 text-center border-r border-slate-200">{fmtFlow(totalInfluent)} mÂ³/h</td>
                  <td className="p-1.5 text-center">{fmtFlow(avgInfluent)} mÂ³/h</td>
                </tr>
                <tr className="bg-slate-50/50">
                  <td className="p-1.5 font-medium border-r border-slate-200">Effluent Flow Rate</td>
                  <td className="p-1.5 text-center border-r border-slate-200">{fmtFlow(totalEffluent)} mÂ³/h</td>
                  <td className="p-1.5 text-center">{fmtFlow(avgEffluent)} mÂ³/h</td>
                </tr>
                <tr>
                  <td className="p-1.5 font-medium border-r border-slate-200">Avg pH Level</td>
                  <td className="p-1.5 text-center border-r border-slate-200" colSpan={2}>{fmt(avgPh)} pH</td>
                </tr>
                <tr className="bg-slate-50/50">
                  <td className="p-1.5 font-medium border-r border-slate-200">Avg COD Level</td>
                  <td className="p-1.5 text-center border-r border-slate-200" colSpan={2}>{fmt(avgCod)} mg/L</td>
                </tr>
                <tr>
                  <td className="p-1.5 font-medium border-r border-slate-200">COD Removal Efficiency</td>
                  <td className="p-1.5 text-center border-r border-slate-200 font-bold text-emerald-700" colSpan={2}>{avgCodRemoval}{avgCodRemoval !== "N/A" ? "%" : ""}</td>
                </tr>
                <tr className="bg-slate-50/50">
                  <td className="p-1.5 font-medium border-r border-slate-200">Total Log Entries</td>
                  <td className="p-1.5 text-center border-r border-slate-200 font-bold" colSpan={2}>{realLogs.length} entries</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Flow Trend Chart (Dynamic SVG from real logs) */}
          <div className="border border-slate-300 rounded-md overflow-hidden flex flex-col">
            <div className="bg-[#0a3663] text-white text-[11px] font-bold uppercase tracking-wider px-3 py-1 flex items-center justify-between">
              <span>Flow Trend (mÂ³/h)</span>
              <div className="flex items-center gap-3 text-[9px] font-normal normal-case">
                <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 bg-blue-600 inline-block"></span> Influent</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 bg-emerald-600 inline-block"></span> Effluent</span>
              </div>
            </div>
            <div className="p-2 flex-1 flex items-center justify-center">
              {chartLogs.length >= 2 ? (
                <svg className="w-full h-32 text-xs" viewBox="0 0 320 120">
                  <line x1="30" y1="20" x2="315" y2="20" stroke="#e2e8f0" strokeDasharray="2,2" />
                  <line x1="30" y1="45" x2="315" y2="45" stroke="#e2e8f0" strokeDasharray="2,2" />
                  <line x1="30" y1="70" x2="315" y2="70" stroke="#e2e8f0" strokeDasharray="2,2" />
                  <line x1="30" y1="100" x2="315" y2="100" stroke="#cbd5e1" />
                  <polyline fill="none" stroke="#2563eb" strokeWidth="2" points={svgPoints("influentFlowRate")} />
                  <polyline fill="none" stroke="#16a34a" strokeWidth="2" points={svgPoints("effluentFlowRate")} />
                  {xLabels.map(({ x, label }) => (
                    <text key={x} x={x} y="116" textAnchor="middle" fontSize="7" fill="#64748b">{label}</text>
                  ))}
                </svg>
              ) : (
                <div className="text-[10px] text-slate-400 text-center py-4">
                  {realLogs.length === 0 ? "No operator logs recorded yet." : "Need â‰¥ 2 logs to draw trend chart."}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ROW 2: WATER QUALITY & INVENTORY */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {/* Water Quality / Compliance */}
          <div className="border border-slate-300 rounded-md overflow-hidden flex flex-col">
            <div className="bg-[#0a3663] text-white text-[11px] font-bold uppercase tracking-wider px-3 py-1">2. Water Quality / Compliance</div>
            <table className="w-full text-[10px] border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                  <th className="p-1.5 text-left border-r border-slate-300">Parameter</th>
                  <th className="p-1.5 text-center border-r border-slate-300">Avg Value</th>
                  <th className="p-1.5 text-center border-r border-slate-300">CEA Limit</th>
                  <th className="p-1.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="p-1.5 font-medium border-r border-slate-200">pH</td>
                  <td className="p-1.5 text-center border-r border-slate-200">{fmt(avgPh)}</td>
                  <td className="p-1.5 text-center border-r border-slate-200">6.0 â€“ 9.0</td>
                  <td className="p-1.5 text-center">{statusBadge(phCompliant)}</td>
                </tr>
                <tr className="bg-slate-50/50">
                  <td className="p-1.5 font-medium border-r border-slate-200">BOD</td>
                  <td className="p-1.5 text-center border-r border-slate-200">{fmt(avgBod)} mg/L</td>
                  <td className="p-1.5 text-center border-r border-slate-200">â‰¤ 30 mg/L</td>
                  <td className="p-1.5 text-center">{statusBadge(bodCompliant)}</td>
                </tr>
                <tr>
                  <td className="p-1.5 font-medium border-r border-slate-200">COD</td>
                  <td className="p-1.5 text-center border-r border-slate-200">{fmt(avgCod)} mg/L</td>
                  <td className="p-1.5 text-center border-r border-slate-200">â‰¤ 150 mg/L</td>
                  <td className="p-1.5 text-center">{statusBadge(codCompliant)}</td>
                </tr>
                <tr className="bg-slate-50/50">
                  <td className="p-1.5 font-medium border-r border-slate-200">TSS</td>
                  <td className="p-1.5 text-center border-r border-slate-200">{fmt(avgTss)} mg/L</td>
                  <td className="p-1.5 text-center border-r border-slate-200">â‰¤ 30 mg/L</td>
                  <td className="p-1.5 text-center">{statusBadge(tssCompliant)}</td>
                </tr>
                <tr>
                  <td className="p-1.5 font-medium border-r border-slate-200">Avg Influent Flow</td>
                  <td className="p-1.5 text-center border-r border-slate-200">{fmtFlow(avgInfluent)} mÂ³/h</td>
                  <td className="p-1.5 text-center border-r border-slate-200">â€”</td>
                  <td className="p-1.5 text-center font-bold text-slate-500">â€”</td>
                </tr>
              </tbody>
            </table>
            {complianceRecords.length > 0 && (
              <div className="px-2 pb-1 mt-1">
                <div className="text-[9px] font-bold text-slate-600 mb-1">Compliance Records ({complianceRecords.length}):</div>
                {complianceRecords.slice(0, 3).map((r, i) => (
                  <div key={i} className="text-[9px] flex justify-between border-b border-slate-100 py-0.5">
                    <span>{r.parameterName}: {r.measuredValue} {r.unit}</span>
                    <span className={r.status === "Violation" ? "text-rose-600 font-bold" : "text-emerald-600 font-bold"}>{r.status}</span>
                  </div>
                ))}
              </div>
            )}
            <div className={`m-2 p-2 ${overallCompliant ? "bg-emerald-50 border-emerald-300 text-emerald-800" : "bg-rose-50 border-rose-300 text-rose-800"} border rounded flex items-center gap-2 text-[10px] font-semibold`}>
              {overallCompliant
                ? <><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>All monitored parameters within permissible limits.</span></>
                : <><AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" /><span>{violations.length} violation(s) detected â€” immediate action required.</span></>
              }
            </div>
          </div>

          {/* Inventory */}
          <div className="border border-slate-300 rounded-md overflow-hidden flex flex-col">
            <div className="bg-[#0a3663] text-white text-[11px] font-bold uppercase tracking-wider px-3 py-1">3. Inventory &amp; Stock</div>
            {inventoryItems.length > 0 ? (
              <table className="w-full text-[10px] border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                    <th className="p-1.5 text-left border-r border-slate-300">Item</th>
                    <th className="p-1.5 text-center border-r border-slate-300">Category</th>
                    <th className="p-1.5 text-center border-r border-slate-300">Qty</th>
                    <th className="p-1.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {inventoryItems.slice(0, 6).map((item, idx) => (
                    <tr key={`rep-inv-${item.id || idx}-${idx}`} className={idx % 2 === 1 ? "bg-slate-50/50" : ""}>
                      <td className="p-1.5 font-medium border-r border-slate-200">{item.itemName}</td>
                      <td className="p-1.5 text-center border-r border-slate-200">{item.category}</td>
                      <td className="p-1.5 text-center border-r border-slate-200">{item.quantity} {item.unit}</td>
                      <td className={`p-1.5 text-center font-bold ${item.status === "Low Stock" ? "text-amber-600" : "text-emerald-600"}`}>{item.status}</td>
                    </tr>
                  ))}
                  {inventoryItems.length > 6 && (
                    <tr className="bg-slate-100"><td colSpan={4} className="p-1.5 text-center text-slate-500 italic">+{inventoryItems.length - 6} more items</td></tr>
                  )}
                </tbody>
              </table>
            ) : (
              <div className="p-4 text-[10px] text-slate-400 text-center">No inventory items recorded.</div>
            )}
            {inventoryItems.filter(i => i.status === "Low Stock").length > 0 && (
              <div className="m-2 p-2 bg-amber-50 border border-amber-200 rounded flex items-center gap-2 text-[10px] text-amber-800 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>{inventoryItems.filter(i => i.status === "Low Stock").length} item(s) below minimum threshold â€” reorder required.</span>
              </div>
            )}
          </div>
        </div>

        {/* ROW 3: OPERATOR LOGS & MAINTENANCE */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {/* Recent Operator Logs */}
          <div className="border border-slate-300 rounded-md overflow-hidden flex flex-col">
            <div className="bg-[#0a3663] text-white text-[11px] font-bold uppercase tracking-wider px-3 py-1">4. Recent Operator Shift Logs</div>
            {realLogs.length > 0 ? (
              <table className="w-full text-[10px] border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                    <th className="p-1.5 text-left border-r border-slate-300">Operator</th>
                    <th className="p-1.5 text-center border-r border-slate-300">Inf</th>
                    <th className="p-1.5 text-center border-r border-slate-300">Eff</th>
                    <th className="p-1.5 text-center border-r border-slate-300">pH</th>
                    <th className="p-1.5 text-center border-r border-slate-300">COD</th>
                    <th className="p-1.5 text-center">BOD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {realLogs.slice(0, 6).map((log, idx) => (
                    <tr key={`rep-log-${log.id || idx}-${idx}`} className={idx % 2 === 1 ? "bg-slate-50/50" : ""}>
                      <td className="p-1.5 font-medium border-r border-slate-200 max-w-[80px] truncate">{log.operatorName || "â€”"}</td>
                      <td className="p-1.5 text-center border-r border-slate-200">{log.influentFlowRate}</td>
                      <td className="p-1.5 text-center border-r border-slate-200">{log.effluentFlowRate}</td>
                      <td className="p-1.5 text-center border-r border-slate-200">{log.phLevel}</td>
                      <td className="p-1.5 text-center border-r border-slate-200">{log.codLevel}</td>
                      <td className="p-1.5 text-center">{log.bodLevel ?? "â€”"}</td>
                    </tr>
                  ))}
                  {realLogs.length > 6 && (
                    <tr className="bg-slate-100"><td colSpan={6} className="p-1.5 text-center text-slate-500 italic">+{realLogs.length - 6} more entries</td></tr>
                  )}
                </tbody>
              </table>
            ) : (
              <div className="p-4 text-[10px] text-slate-400 text-center">No operator logs recorded yet.</div>
            )}
          </div>

          {/* Maintenance */}
          <div className="border border-slate-300 rounded-md overflow-hidden flex flex-col">
            <div className="bg-[#0a3663] text-white text-[11px] font-bold uppercase tracking-wider px-3 py-1">5. Maintenance &amp; Incidents</div>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border-b border-slate-300">
              <table className="w-full text-[9px] border-collapse bg-white rounded">
                <thead><tr className="bg-slate-200 text-slate-700"><th colSpan={2} className="p-1 text-left font-bold border-b border-slate-300">Maintenance Summary</th></tr></thead>
                <tbody className="divide-y divide-slate-200">
                  <tr><td className="p-1">Total Logs</td><td className="p-1 text-center font-bold">{maintenanceLogs.length}</td></tr>
                  <tr><td className="p-1">Completed</td><td className="p-1 text-center font-bold text-emerald-700">{completedMaint}</td></tr>
                  <tr><td className="p-1">Pending</td><td className="p-1 text-center font-bold text-amber-700">{pendingMaint}</td></tr>
                  <tr><td className="p-1">Breakdowns</td><td className="p-1 text-center font-bold text-rose-700">{breakdownMaint}</td></tr>
                </tbody>
              </table>
              <table className="w-full text-[9px] border-collapse bg-white rounded">
                <thead>
                  <tr className="bg-slate-200 text-slate-700">
                    <th className="p-1 text-left font-bold border-b border-slate-300">Equipment</th>
                    <th className="p-1 text-center font-bold border-b border-slate-300">Tasks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {topEquipment.length > 0 ? topEquipment.map(([name, count], i) => (
                    <tr key={`eq-${name}-${i}`}><td className="p-1 truncate max-w-[70px]">{name}</td><td className="p-1 text-center font-bold">{count}</td></tr>
                  )) : <tr><td colSpan={2} className="p-1 text-slate-400 text-center">No records</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="p-1">
              <div className="text-[9px] font-bold text-slate-700 uppercase mb-1">Recent Maintenance Logs</div>
              {maintenanceLogs.length > 0 ? (
                <table className="w-full text-[9px] border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                      <th className="p-1 text-left border-r border-slate-300">Equipment</th>
                      <th className="p-1 text-center border-r border-slate-300">Type</th>
                      <th className="p-1 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {maintenanceLogs.slice(0, 3).map((m, i) => (
                      <tr key={`rep-maint-${m.id || i}-${i}`} className="border-b border-slate-200">
                        <td className="p-1 border-r border-slate-200 font-medium truncate max-w-[90px]">{m.equipmentName}</td>
                        <td className="p-1 border-r border-slate-200 text-center">{m.maintenanceType}</td>
                        <td className={`p-1 text-center font-bold ${m.status === "Completed" ? "text-emerald-600" : "text-amber-600"}`}>{m.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <div className="text-[9px] text-slate-400 text-center py-2">No maintenance records.</div>}
            </div>
          </div>
        </div>

        {/* SUMMARY */}
        <div className="border border-slate-300 rounded-md overflow-hidden mb-6">
          <div className="bg-[#0a3663] text-white text-[11px] font-bold uppercase tracking-wider px-3 py-1">6. Summary</div>
          <div className="p-3 bg-slate-50 flex items-center justify-between gap-4">
            <p className="text-[10px] text-slate-700 leading-relaxed max-w-xl">
              The Central WWTP - Plant 01 has recorded <strong>{realLogs.length}</strong> operator shift log entries during the reporting period ({reportingPeriod}).
              Average influent flow: <strong>{fmtFlow(avgInfluent)} mÂ³/h</strong>; effluent flow: <strong>{fmtFlow(avgEffluent)} mÂ³/h</strong>.
              COD removal efficiency: <strong>{avgCodRemoval}{avgCodRemoval !== "N/A" ? "%" : ""}</strong>.
              {overallCompliant
                ? " All water quality parameters are within CEA regulatory limits."
                : ` ${violations.length} compliance violation(s) detected â€” immediate corrective action is required.`}
              {" "}Inventory: <strong>{inventoryItems.length}</strong> items, <strong>{inventoryItems.filter(i => i.status === "Low Stock").length}</strong> low stock.
              Maintenance: <strong>{completedMaint}</strong> completed, <strong>{pendingMaint}</strong> pending.
            </p>
            <div className={`border-2 ${overallCompliant ? "border-emerald-500 bg-emerald-50" : "border-rose-500 bg-rose-50"} rounded-lg p-2.5 flex items-center gap-2 shrink-0`}>
              {overallCompliant
                ? <><CheckCircle2 className="w-6 h-6 text-emerald-600" /><span className="text-xs font-black text-emerald-700 tracking-wider">COMPLIANT</span></>
                : <><AlertTriangle className="w-6 h-6 text-rose-600" /><span className="text-xs font-black text-rose-700 tracking-wider">VIOLATION</span></>
              }
            </div>
          </div>
        </div>

        {/* SIGNATURE BLOCK */}
        <div className="pt-2 border-t border-slate-300 mb-3">
          <div className="grid grid-cols-3 gap-6 text-center text-[10px]">
            <div>
              <div className="text-slate-500 mb-6 font-medium">Prepared By:</div>
              <div className="h-8 flex items-end justify-center mb-1">
                <svg className="w-24 h-6 text-slate-700" viewBox="0 0 100 30"><path d="M10 20 Q 20 5, 30 18 T 50 15 T 70 25 T 90 10" fill="none" stroke="#1e293b" strokeWidth="1.5" /></svg>
              </div>
              <div className="border-t border-slate-300 pt-1 font-bold text-slate-800">{user?.name || "â€”"} ({user?.role || "â€”"})</div>
            </div>
            <div>
              <div className="text-slate-500 mb-6 font-medium">Verified By:</div>
              <div className="h-8 flex items-end justify-center mb-1">
                <svg className="w-24 h-6 text-slate-700" viewBox="0 0 100 30"><path d="M15 15 Q 30 25, 45 10 T 75 20 T 85 15" fill="none" stroke="#1e293b" strokeWidth="1.5" /></svg>
              </div>
              <div className="border-t border-slate-300 pt-1 font-bold text-slate-800">Utility Engineer</div>
            </div>
            <div>
              <div className="text-slate-500 mb-6 font-medium">Approved By:</div>
              <div className="h-8 flex items-end justify-center mb-1">
                <svg className="w-24 h-6 text-slate-700" viewBox="0 0 100 30"><path d="M10 12 Q 25 5, 40 22 T 65 8 T 90 18" fill="none" stroke="#1e293b" strokeWidth="1.5" /></svg>
              </div>
              <div className="border-t border-slate-300 pt-1 font-bold text-slate-800">Consultant / Manager</div>
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="text-center text-[9px] text-slate-400 border-t border-slate-200 pt-2">
          System-generated report from WTPS Live Data â€” {generatedDateStr}. No manual signature required.
        </div>
      </div>
    </div>
  );
}
