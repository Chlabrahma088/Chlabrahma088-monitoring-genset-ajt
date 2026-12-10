"use client";

import { useState } from "react";
import { Activity, AlertTriangle, Box, Layers, Radio, Zap } from "lucide-react";
import { Powerhouse3D } from "@/components/Powerhouse3D";
import { GENSET_UNITS } from "@/lib/gensetSpecs";
import { GensetId } from "@/types/genset";

interface SingleLineDiagramProps {
  activeUnit: GensetId;
  onSelectUnit: (unitId: GensetId) => void;
  effectiveKw: number;
  loadPct: number;
  voltAvg: number;
  freq: number;
  anomalyCount: number;
  simulating: boolean;
  onToggleSimulation: () => void;
}

export function SingleLineDiagram({
  activeUnit,
  onSelectUnit,
  effectiveKw,
  loadPct,
  voltAvg,
  freq,
  anomalyCount,
  simulating,
  onToggleSimulation,
}: SingleLineDiagramProps) {
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const isAuto = GENSET_UNITS[activeUnit].mode === "AUTO";
  const flowColor =
    anomalyCount > 0 ? "#fb7185" : isAuto ? "#38bdf8" : "#fbbf24";

  const gs1Active = activeUnit === "GS-1";
  const gs2Active = activeUnit === "GS-2";
  const gs3Active = activeUnit === "GS-3";

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-sm">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-slate-900/80 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-xs font-bold tracking-wide text-white sm:text-sm">
              Live 3D Single Line Diagram (SLD) — Power Flow ke Panel MDP
            </h2>
            <p className="text-[11px] text-slate-400">
              Visualisasi Digital Twin Powerhouse — klik unit genset untuk
              berpindah cabang operasi
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {anomalyCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-300 ring-1 ring-rose-500/40">
              <AlertTriangle className="h-3.5 w-3.5" />
              {anomalyCount} ANOMALI TERDETEKSI
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${
              isAuto
                ? "bg-sky-500/15 text-sky-300 ring-sky-500/30"
                : "bg-amber-500/15 text-amber-300 ring-amber-500/30"
            }`}
          >
            <Activity className="h-3 w-3" />
            {isAuto
              ? "CABANG AUTO • SYNC BUSBAR (6 JAM)"
              : "CABANG MANUAL • NONSTOP DIRECT"}
          </span>

          {/* 3D / 2D View Switcher */}
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("3d")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                viewMode === "3d"
                  ? "bg-sky-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode("2d")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                viewMode === "2d"
                  ? "bg-sky-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              2D SLD
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleSimulation}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
              simulating
                ? "bg-emerald-500 text-slate-950 shadow-xs"
                : "bg-slate-800 text-slate-200 ring-1 ring-slate-700 hover:bg-slate-700"
            }`}
          >
            <Radio
              className={`h-3.5 w-3.5 ${simulating ? "animate-pulse" : ""}`}
            />
            Simulasi Live: {simulating ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 3D Powerhouse or 2D Schematic View */}
      {viewMode === "3d" ? (
        <Powerhouse3D
          activeUnit={activeUnit}
          onSelectUnit={onSelectUnit}
          effectiveKw={effectiveKw}
          loadPct={loadPct}
          voltAvg={voltAvg}
          freq={freq}
          anomalyCount={anomalyCount}
        />
      ) : (
        <div className="p-3 sm:p-4">
          <svg
            viewBox="0 0 920 264"
            className="h-auto w-full select-none"
            role="img"
            aria-label="Single Line Diagram Genset 1, 2, 3 ke Main Distribution Panel"
          >
            <defs>
              <pattern
                id="sld-grid"
                width="24"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 24 0 L 0 0 0 24"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="0.7"
                />
              </pattern>
            </defs>
            <rect
              x="0"
              y="0"
              width="920"
              height="264"
              rx="12"
              fill="url(#sld-grid)"
            />

            {/* Busbar lines */}
            <path
              d="M 238 56 H 312 V 92 H 362"
              fill="none"
              stroke={gs1Active ? flowColor : "#334155"}
              strokeWidth={gs1Active ? 3.5 : 2}
              className={gs1Active ? "sld-flow-active" : ""}
            />
            <path
              d="M 238 140 H 312 V 108 H 362"
              fill="none"
              stroke={gs2Active ? flowColor : "#334155"}
              strokeWidth={gs2Active ? 3.5 : 2}
              className={gs2Active ? "sld-flow-active" : ""}
            />
            <path
              d="M 556 100 H 636 V 124 H 676"
              fill="none"
              stroke={isAuto ? flowColor : "#334155"}
              strokeWidth={isAuto ? 3.5 : 2}
              className={isAuto ? "sld-flow-active" : ""}
            />
            <path
              d="M 238 222 H 636 V 164 H 676"
              fill="none"
              stroke={gs3Active ? flowColor : "#334155"}
              strokeWidth={gs3Active ? 3.5 : 2}
              className={gs3Active ? "sld-flow-active" : ""}
            />

            <circle cx="312" cy="92" r="5" fill={gs1Active ? flowColor : "#475569"} />
            <circle cx="312" cy="108" r="5" fill={gs2Active ? flowColor : "#475569"} />
            <circle cx="636" cy="124" r="5" fill={isAuto ? flowColor : "#475569"} />
            <circle cx="636" cy="164" r="5" fill={gs3Active ? flowColor : "#475569"} />

            <rect
              x="388"
              y="209"
              width="168"
              height="24"
              rx="12"
              fill="#0f172a"
              stroke={gs3Active ? "#f59e0b" : "#334155"}
              strokeWidth="1"
            />
            <text
              x="472"
              y="225"
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill={gs3Active ? "#fcd34d" : "#64748b"}
            >
              MANUAL DIRECT FEEDER
            </text>

            {/* GENSET 1 */}
            <g onClick={() => onSelectUnit("GS-1")} className="cursor-pointer">
              <rect
                x="24"
                y="22"
                width="214"
                height="68"
                rx="12"
                fill={gs1Active ? "#0c2538" : "#0f172a"}
                stroke={gs1Active ? flowColor : "#334155"}
                strokeWidth={gs1Active ? 2.2 : 1.2}
              />
              <circle cx="42" cy="43" r="5" fill={gs1Active ? "#38bdf8" : "#475569"} />
              <text x="54" y="47" fontSize="12.5" fontWeight="800" fill={gs1Active ? "#ffffff" : "#cbd5e1"}>
                GENSET 1
              </text>
              <rect x="166" y="33" width="60" height="19" rx="9.5" fill={gs1Active ? "#0284c7" : "#1e293b"} />
              <text x="196" y="45.5" textAnchor="middle" fontSize="9" fontWeight="700" fill={gs1Active ? "#ffffff" : "#94a3b8"}>
                {gs1Active ? "ONLINE" : "STANDBY"}
              </text>
              <text x="42" y="68" fontSize="10.5" fill="#94a3b8">
                500 kVA • Adaro Jasa Tirta (Auto)
              </text>
            </g>

            {/* GENSET 2 */}
            <g onClick={() => onSelectUnit("GS-2")} className="cursor-pointer">
              <rect
                x="24"
                y="106"
                width="214"
                height="68"
                rx="12"
                fill={gs2Active ? "#0b2a2d" : "#0f172a"}
                stroke={gs2Active ? flowColor : "#334155"}
                strokeWidth={gs2Active ? 2.2 : 1.2}
              />
              <circle cx="42" cy="127" r="5" fill={gs2Active ? "#2dd4bf" : "#475569"} />
              <text x="54" y="131" fontSize="12.5" fontWeight="800" fill={gs2Active ? "#ffffff" : "#cbd5e1"}>
                GENSET 2
              </text>
              <rect x="166" y="117" width="60" height="19" rx="9.5" fill={gs2Active ? "#0d9488" : "#1e293b"} />
              <text x="196" y="129.5" textAnchor="middle" fontSize="9" fontWeight="700" fill={gs2Active ? "#ffffff" : "#94a3b8"}>
                {gs2Active ? "ONLINE" : "STANDBY"}
              </text>
              <text x="42" y="152" fontSize="10.5" fill="#94a3b8">
                500 kVA • Adaro Jasa Tirta (Auto)
              </text>
            </g>

            {/* GENSET 3 */}
            <g onClick={() => onSelectUnit("GS-3")} className="cursor-pointer">
              <rect
                x="24"
                y="188"
                width="214"
                height="68"
                rx="12"
                fill={gs3Active ? "#2c1f09" : "#0f172a"}
                stroke={gs3Active ? flowColor : "#334155"}
                strokeWidth={gs3Active ? 2.2 : 1.2}
              />
              <circle cx="42" cy="209" r="5" fill={gs3Active ? "#fbbf24" : "#475569"} />
              <text x="54" y="213" fontSize="12.5" fontWeight="800" fill={gs3Active ? "#ffffff" : "#cbd5e1"}>
                GENSET 3
              </text>
              <rect x="166" y="199" width="60" height="19" rx="9.5" fill={gs3Active ? "#d97706" : "#1e293b"} />
              <text x="196" y="211.5" textAnchor="middle" fontSize="9" fontWeight="700" fill={gs3Active ? "#ffffff" : "#94a3b8"}>
                {gs3Active ? "ONLINE" : "STANDBY"}
              </text>
              <text x="42" y="234" fontSize="10.5" fill="#94a3b8">
                550 kVA • Diamond Hire (Manual)
              </text>
            </g>

            {/* AUTO SYNC PANEL */}
            <g>
              <rect
                x="362"
                y="56"
                width="194"
                height="88"
                rx="14"
                fill={isAuto ? "#0f2438" : "#0f172a"}
                stroke={isAuto ? flowColor : "#334155"}
                strokeWidth={isAuto ? 2 : 1.2}
              />
              <text x="459" y="80" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={isAuto ? "#e0f2fe" : "#94a3b8"}>
                AUTO SYNC PANEL
              </text>
              <text x="459" y="98" textAnchor="middle" fontSize="10" fill="#94a3b8">
                Siklus Sync: Setiap 6 Jam
              </text>
              <rect x="390" y="110" width="138" height="22" rx="8" fill={isAuto ? "#0369a1" : "#1e293b"} />
              <text x="459" y="125" textAnchor="middle" fontSize="10" fontWeight="700" fill={isAuto ? "#ffffff" : "#64748b"}>
                {isAuto ? `PHASE LOCK • ${freq.toFixed(2)} Hz` : "BYPASS / MANUAL"}
              </text>
            </g>

            {/* MDP */}
            <g>
              <rect
                x="676"
                y="52"
                width="220"
                height="168"
                rx="16"
                fill="#0f172a"
                stroke={flowColor}
                strokeWidth="2.2"
              />
              <text x="786" y="76" textAnchor="middle" fontSize="11" fontWeight="800" letterSpacing="0.8" fill="#94a3b8">
                MAIN DISTRIBUTION PANEL
              </text>
              <text x="786" y="116" textAnchor="middle" fontSize="30" fontWeight="900" fill="#ffffff" className="tabular-nums">
                {effectiveKw.toFixed(1)}
                <tspan fontSize="14" fontWeight="700" fill="#94a3b8">
                  {" "}kW
                </tspan>
              </text>
              <text x="786" y="138" textAnchor="middle" fontSize="11" fontWeight="700" fill={flowColor}>
                Load {loadPct.toFixed(1)}% • Sumber: {activeUnit}
                {!isAuto ? " (MANUAL)" : ""}
              </text>
              <rect x="694" y="156" width="88" height="46" rx="10" fill="#1e293b" />
              <text x="738" y="174" textAnchor="middle" fontSize="9.5" fill="#94a3b8">
                VOLT AVG
              </text>
              <text x="738" y="193" textAnchor="middle" fontSize="13" fontWeight="800" fill="#f8fafc">
                {voltAvg.toFixed(1)} V
              </text>
              <rect x="790" y="156" width="88" height="46" rx="10" fill="#1e293b" />
              <text x="834" y="174" textAnchor="middle" fontSize="9.5" fill="#94a3b8">
                FREQ
              </text>
              <text x="834" y="193" textAnchor="middle" fontSize="13" fontWeight="800" fill="#f8fafc">
                {freq.toFixed(2)} Hz
              </text>
            </g>
          </svg>
        </div>
      )}
    </section>
  );
}
