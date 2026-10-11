"use client";

import React, { useState } from 'react';
import {
  LineChart,
  Line,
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

// ΓöÇΓöÇ Dataset per parameter ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
const datasets: Record<string, { time: string; value: number }[]> = {
  COD: [
    { time: '06:00', value: 47 },
    { time: '08:00', value: 44 },
    { time: '10:00', value: 40 },
    { time: '12:00', value: 55 },
    { time: '14:00', value: 36 },
    { time: '16:00', value: 42 },
    { time: '18:00', value: 35 },
  ],
  BOD: [
    { time: '06:00', value: 18 },
    { time: '08:00', value: 15 },
    { time: '10:00', value: 12 },
    { time: '12:00', value: 22 },
    { time: '14:00', value: 10 },
    { time: '16:00', value: 14 },
    { time: '18:00', value: 11 },
  ],
  PH: [
    { time: '06:00', value: 7.1 },
    { time: '08:00', value: 7.3 },
    { time: '10:00', value: 7.2 },
    { time: '12:00', value: 6.9 },
    { time: '14:00', value: 7.5 },
    { time: '16:00', value: 7.4 },
    { time: '18:00', value: 7.3 },
  ],
  TSS: [
    { time: '06:00', value: 12 },
    { time: '08:00', value: 10 },
    { time: '10:00', value: 8 },
    { time: '12:00', value: 15 },
    { time: '14:00', value: 7 },
    { time: '16:00', value: 9 },
    { time: '18:00', value: 6 },
  ],
  FLOW: [
    { time: '06:00', value: 148 },
    { time: '08:00', value: 155 },
    { time: '10:00', value: 152 },
    { time: '12:00', value: 160 },
    { time: '14:00', value: 145 },
    { time: '16:00', value: 150 },
    { time: '18:00', value: 143 },
  ],
};

// ΓöÇΓöÇ Per-parameter config ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
const paramConfig: Record<
  string,
  { color: string; gradient: [string, string]; label: string; unit: string; limit?: number }
> = {
  COD: {
    color: '#00e5ff',
    gradient: ['rgba(0,229,255,0.3)', 'rgba(0,229,255,0.0)'],
    label: 'COD (Chemical Oxygen Demand)',
    unit: 'mg/L',
    limit: 50,
  },
  BOD: {
    color: '#4ade80',
    gradient: ['rgba(74,222,128,0.3)', 'rgba(74,222,128,0.0)'],
    label: 'BOD (Biological Oxygen Demand)',
    unit: 'mg/L',
    limit: 30,
  },
  PH: {
    color: '#a855f7',
    gradient: ['rgba(168,85,247,0.35)', 'rgba(168,85,247,0.0)'],
    label: 'pH Level',
    unit: 'pH',
  },
  TSS: {
    color: '#f59e0b',
    gradient: ['rgba(245,158,11,0.35)', 'rgba(245,158,11,0.0)'],
    label: 'TSS (Total Suspended Solids)',
    unit: 'mg/L',
    limit: 30,
  },
  FLOW: {
    color: '#3b82f6',
    gradient: ['rgba(59,130,246,0.35)', 'rgba(59,130,246,0.0)'],
    label: 'Effluent Flow Rate',
    unit: 'm┬│/h',
  },
};

const TABS = ['COD', 'BOD', 'PH', 'TSS', 'FLOW'] as const;

// ΓöÇΓöÇ Custom Tooltip ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
const CustomTooltip = ({
  active,
  payload,
  label,
  unit,
  color,
}: any) => {
  if (active && payload && payload.length) {
    return (
      <div
        style={{
          backgroundColor: '#1e293b',
          border: '1px solid #334155',
          borderRadius: 10,
          padding: '8px 14px',
          color: '#f8fafc',
          fontSize: 13,
        }}
      >
        <div style={{ color: '#94a3b8', marginBottom: 4 }}>{label}</div>
        <div style={{ color, fontWeight: 700, fontSize: 16 }}>
          {payload[0].value} <span style={{ fontSize: 12, color: '#94a3b8' }}>{unit}</span>
        </div>
      </div>
    );
  }
  return null;
};

// ΓöÇΓöÇ Main Component ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
export default function WaterQualityChart() {
  const [activeParam, setActiveParam] = useState<(typeof TABS)[number]>('COD');

  const cfg = paramConfig[activeParam];
  const data = datasets[activeParam];
  const gradientId = `grad-${activeParam}`;

  return (
    <div
      style={{
        background: 'linear-gradient(135deg, #0f172a 0%, #1a2744 100%)',
        borderRadius: 18,
        padding: '20px 24px 16px',
        border: '1px solid #1e293b',
      }}
    >
      {/* ΓöÇΓöÇ Header row ΓöÇΓöÇ */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <Activity size={16} color="#00e5ff" />
            <span style={{ color: '#f8fafc', fontWeight: 700, fontSize: 15 }}>
              Water Quality Telemetry Analytics
            </span>
          </div>
          <div style={{ color: '#94a3b8', fontSize: 12 }}>
            Showing{' '}
            <span style={{ color: cfg.color, fontWeight: 600 }}>{cfg.label}</span>{' '}
            vs CEA Sri Lanka Regulatory Limits
          </div>
        </div>

        {/* ΓöÇΓöÇ Tab buttons ΓöÇΓöÇ */}
        <div style={{ display: 'flex', gap: 4 }}>
          {TABS.map((tab) => {
            const isActive = tab === activeParam;
            return (
              <button
                key={tab}
                onClick={() => setActiveParam(tab)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 8,
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 13,
                  background: isActive ? paramConfig[tab].color : '#1e293b',
                  color: isActive ? '#0f172a' : '#94a3b8',
                  transition: 'all 0.2s',
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* ΓöÇΓöÇ Chart ΓöÇΓöÇ */}
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: -10 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={cfg.gradient[0]} />
              <stop offset="95%" stopColor={cfg.gradient[1]} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
          <XAxis
            dataKey="time"
            stroke="#334155"
            tick={{ fill: '#64748b', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#334155"
            tick={{ fill: '#64748b', fontSize: 11 }}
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
              label={{ value: `Limit ${cfg.limit}`, fill: '#ef4444', fontSize: 11, position: 'insideTopRight' }}
            />
          )}

          <Tooltip content={<CustomTooltip unit={cfg.unit} color={cfg.color} />} />

          <Area
            type="monotone"
            dataKey="value"
            stroke={cfg.color}
            strokeWidth={2.5}
            fill={`url(#${gradientId})`}
            dot={{ r: 4, fill: cfg.color, strokeWidth: 2, stroke: '#0f172a' }}
            activeDot={{ r: 6, fill: cfg.color }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
