"use client";

import React, { useMemo, useState } from 'react';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
  ReferenceLine,
} from 'recharts';
import { Activity } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

// ── Per-parameter config (CEA Sri Lanka Gazette No. 2264/17) ───────────────────
const paramConfig: Record<
  string,
  {
    color: string;
    lightColor: string;
    gradient: [string, string];
    lightGradient: [string, string];
    label: string;
    unit: string;
    field: string;
    limit?: number;
    minLimit?: number;
  }
> = {
  COD: {
    color: '#00e5ff',
    lightColor: '#0891b2',
    gradient: ['rgba(0,229,255,0.3)', 'rgba(0,229,255,0.0)'],
    lightGradient: ['rgba(8,145,178,0.22)', 'rgba(8,145,178,0.0)'],
    label: 'COD (Chemical Oxygen Demand)',
    unit: 'mg/L',
    field: 'codLevel',
    limit: 250,
  },
  BOD: {
    color: '#4ade80',
    lightColor: '#16a34a',
    gradient: ['rgba(74,222,128,0.3)', 'rgba(74,222,128,0.0)'],
    lightGradient: ['rgba(22,163,74,0.22)', 'rgba(22,163,74,0.0)'],
    label: 'BOD (Biological Oxygen Demand)',
    unit: 'mg/L',
    field: 'bodLevel',
    limit: 30,
  },
  PH: {
    color: '#a855f7',
    lightColor: '#9333ea',
    gradient: ['rgba(168,85,247,0.35)', 'rgba(168,85,247,0.0)'],
    lightGradient: ['rgba(147,51,234,0.22)', 'rgba(147,51,234,0.0)'],
    label: 'pH Level',
    unit: 'pH',
    field: 'phLevel',
    limit: 8.5,
    minLimit: 6.0,
  },
  TSS: {
    color: '#f59e0b',
    lightColor: '#d97706',
    gradient: ['rgba(245,158,11,0.35)', 'rgba(245,158,11,0.0)'],
    lightGradient: ['rgba(217,119,6,0.22)', 'rgba(217,119,6,0.0)'],
    label: 'TSS (Total Suspended Solids)',
    unit: 'mg/L',
    field: 'tssLevel',
    limit: 50,
  },
  FLOW: {
    color: '#3b82f6',
    lightColor: '#2563eb',
    gradient: ['rgba(59,130,246,0.35)', 'rgba(59,130,246,0.0)'],
    lightGradient: ['rgba(37,99,235,0.22)', 'rgba(37,99,235,0.0)'],
    label: 'Effluent Flow Rate',
    unit: 'm³/h',
    field: 'effluentFlowRate',
  },
};

const TABS = ['COD', 'BOD', 'PH', 'TSS', 'FLOW'] as const;

// ── Custom Tooltip ─────────────────────────────────────────────────────────────
const CustomTooltip = ({
  active,
  payload,
  label,
  unit,
  color,
  isDark,
}: any) => {
  if (active && payload && payload.length) {
    return (
      <div
        style={{
          backgroundColor: isDark ? '#1e293b' : '#ffffff',
          border: `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
          borderRadius: 10,
          padding: '8px 14px',
          color: isDark ? '#f8fafc' : '#0f172a',
          fontSize: 13,
          boxShadow: isDark ? 'none' : '0 4px 12px rgba(15, 23, 42, 0.08)',
        }}
      >
        <div style={{ color: isDark ? '#94a3b8' : '#64748b', marginBottom: 4 }}>{label}</div>
        <div style={{ color, fontWeight: 700, fontSize: 16 }}>
          {payload[0].value}{' '}
          <span style={{ fontSize: 12, color: isDark ? '#94a3b8' : '#64748b' }}>{unit}</span>
        </div>
      </div>
    );
  }
  return null;
};

// ── Main Component ─────────────────────────────────────────────────────────────
export default function WaterQualityChart({ operatorLogs = [] }: { operatorLogs?: any[] }) {
  const [activeParam, setActiveParam] = useState<(typeof TABS)[number]>('COD');
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const cfg = paramConfig[activeParam];
  const strokeColor = isDark ? cfg.color : cfg.lightColor;
  const gradStops = isDark ? cfg.gradient : cfg.lightGradient;
  const gradientId = `grad-${activeParam}-${theme}`;

  const data = useMemo(() => {
    const validLogs = operatorLogs
      .filter((l) => l && l.timestamp && l[cfg.field] !== undefined && l[cfg.field] !== null)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      .slice(-14);

    const fmt = new Intl.DateTimeFormat('en-GB', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Colombo',
    });

    return validLogs.map((l) => ({
      time: fmt.format(new Date(l.timestamp)),
      value: Number(l[cfg.field]),
    }));
  }, [operatorLogs, cfg.field]);

  return (
    <div
      style={{
        background: isDark
          ? 'linear-gradient(135deg, #0f172a 0%, #1a2744 100%)'
          : 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
        borderRadius: 18,
        padding: '20px 24px 16px',
        border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
      }}
    >
      {/* ── Header row ── */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3.5">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <Activity size={16} color={strokeColor} />
            <span style={{ color: isDark ? '#f8fafc' : '#0f172a', fontWeight: 700, fontSize: 15 }}>
              Water Quality Telemetry Analytics
            </span>
          </div>
          <div style={{ color: isDark ? '#94a3b8' : '#475569', fontSize: 12 }}>
            Showing{' '}
            <span style={{ color: strokeColor, fontWeight: 600 }}>{cfg.label}</span>{' '}
            vs CEA Sri Lanka Regulatory Limits
          </div>
        </div>

        {/* ── Tab buttons ── */}
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((tab) => {
            const isActive = tab === activeParam;
            const tabAccent = isDark ? paramConfig[tab].color : paramConfig[tab].lightColor;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveParam(tab)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 8,
                  border: isActive ? 'none' : `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 13,
                  background: isActive ? tabAccent : isDark ? '#1e293b' : '#f1f5f9',
                  color: isActive ? (isDark ? '#0f172a' : '#ffffff') : isDark ? '#94a3b8' : '#475569',
                  transition: 'all 0.2s',
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Chart ── */}
      {data.length === 0 ? (
        <div
          style={{
            height: 260,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isDark ? '#94a3b8' : '#64748b',
            fontSize: 13,
          }}
        >
          No telemetry logs recorded yet for {cfg.label}.
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: -10 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={gradStops[0]} />
                <stop offset="95%" stopColor={gradStops[1]} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} vertical={false} />
            <XAxis
              dataKey="time"
              stroke={isDark ? '#334155' : '#cbd5e1'}
              tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke={isDark ? '#334155' : '#cbd5e1'}
              tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />

            {/* Reference limit line */}
            {cfg.limit && (
              <ReferenceLine
                y={cfg.limit}
                stroke="#ef4444"
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{ value: `Max ${cfg.limit}`, fill: '#ef4444', fontSize: 11, position: 'insideTopRight' }}
              />
            )}
            {cfg.minLimit && (
              <ReferenceLine
                y={cfg.minLimit}
                stroke={isDark ? '#f59e0b' : '#d97706'}
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{ value: `Min ${cfg.minLimit}`, fill: isDark ? '#f59e0b' : '#d97706', fontSize: 11, position: 'insideBottomRight' }}
              />
            )}

            <Tooltip content={<CustomTooltip unit={cfg.unit} color={strokeColor} isDark={isDark} />} />

            <Area
              type="monotone"
              dataKey="value"
              stroke={strokeColor}
              strokeWidth={2.5}
              fill={`url(#${gradientId})`}
              dot={{ r: 4, fill: strokeColor, strokeWidth: 2, stroke: isDark ? '#0f172a' : '#ffffff' }}
              activeDot={{ r: 6, fill: strokeColor }}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
