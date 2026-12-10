"use client";

import { useMemo, useState } from "react";
import { Activity, TrendingUp } from "lucide-react";
import {
  GENSET_UNITS,
  calculateAmpAvg,
  calculateVoltAvg,
  formatMonthLabel,
} from "@/lib/gensetSpecs";
import { GensetId, GensetLogRecord } from "@/types/genset";

type TrendMetricKey = "kw" | "temp" | "oil" | "freq" | "volt" | "fuel" | "amp";

const TREND_METRICS: {
  key: TrendMetricKey;
  label: string;
  unit: string;
  extract: (r: GensetLogRecord) => number;
  decimals: number;
}[] = [
  { key: "kw", label: "Beban (kW)", unit: "kW", extract: (r) => r.kw, decimals: 1 },
  { key: "temp", label: "Temp (°C)", unit: "°C", extract: (r) => r.temp, decimals: 1 },
  { key: "oil", label: "Oil (kPa)", unit: "kPa", extract: (r) => r.oilPressure, decimals: 0 },
  { key: "freq", label: "Freq (Hz)", unit: "Hz", extract: (r) => r.freq, decimals: 2 },
  {
    key: "volt",
    label: "Volt (V)",
    unit: "V",
    extract: (r) => calculateVoltAvg(r.voltR, r.voltS, r.voltT),
    decimals: 1,
  },
  {
    key: "fuel",
    label: "BBM (%)",
    unit: "%",
    extract: (r) => r.fuelLevelPct ?? 75,
    decimals: 0,
  },
  {
    key: "amp",
    label: "Amp (A)",
    unit: "A",
    extract: (r) => calculateAmpAvg(r.ampR, r.ampS, r.ampT),
    decimals: 1,
  },
];

interface MultiUnitTrendChartProps {
  sortedRecords: GensetLogRecord[];
  selectedMonth: string;
  selectedUnit: "ALL" | GensetId;
}

export function MultiUnitTrendChart({
  sortedRecords,
  selectedMonth,
  selectedUnit,
}: MultiUnitTrendChartProps) {
  const [trendKey, setTrendKey] = useState<TrendMetricKey>("kw");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hiddenUnits, setHiddenUnits] = useState<Record<GensetId, boolean>>({
    "GS-1": false,
    "GS-2": false,
    "GS-3": false,
  });

  const activeMetric =
    TREND_METRICS.find((m) => m.key === trendKey) ?? TREND_METRICS[0];

  const chartW = 680;
  const chartH = 240;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const visibleRecords = useMemo(() => {
    if (selectedUnit !== "ALL") return sortedRecords;
    return sortedRecords.filter((r) => !hiddenUnits[r.unitId]);
  }, [sortedRecords, selectedUnit, hiddenUnits]);

  const { minY, maxY, yTicks, seriesByUnit, allPlottedPoints } = useMemo(() => {
    if (visibleRecords.length === 0) {
      return {
        minY: 0,
        maxY: 100,
        yTicks: [0, 25, 50, 75, 100],
        seriesByUnit: {} as Record<
          GensetId,
          { x: number; y: number; val: number; record: GensetLogRecord }[]
        >,
        allPlottedPoints: [] as {
          x: number;
          y: number;
          val: number;
          record: GensetLogRecord;
        }[],
      };
    }

    const timestamps = visibleRecords.map((r) =>
      new Date(`${r.date}T${r.time}:00`).getTime()
    );
    const minT = Math.min(...timestamps);
    const maxT = Math.max(...timestamps);
    const spanT = maxT - minT;

    const vals = visibleRecords.map((r) => activeMetric.extract(r));
    let rawMin = Math.min(...vals);
    let rawMax = Math.max(...vals);
    if (rawMin === rawMax) {
      rawMin -= 5;
      rawMax += 5;
    }
    const pad = (rawMax - rawMin) * 0.16;
    const minVal = Math.max(0, rawMin - pad);
    const maxVal = rawMax + pad;
    const spanY = Math.max(0.01, maxVal - minVal);

    const byUnit: Record<
      GensetId,
      { x: number; y: number; val: number; record: GensetLogRecord }[]
    > = { "GS-1": [], "GS-2": [], "GS-3": [] };
    const allPts: {
      x: number;
      y: number;
      val: number;
      record: GensetLogRecord;
    }[] = [];

    visibleRecords.forEach((r, idx) => {
      const t = timestamps[idx];
      const val = vals[idx];
      const x =
        visibleRecords.length === 1
          ? padL + plotW / 2
          : spanT > 0
            ? padL + ((t - minT) / spanT) * plotW
            : padL + (idx / (visibleRecords.length - 1)) * plotW;
      const y = padT + plotH - ((val - minVal) / spanY) * plotH;
      const pt = { x, y, val, record: r };
      byUnit[r.unitId].push(pt);
      allPts.push(pt);
    });

    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => minVal + spanY * t);
    return {
      minY: minVal,
      maxY: maxVal,
      yTicks: ticks,
      seriesByUnit: byUnit,
      allPlottedPoints: allPts,
    };
  }, [visibleRecords, activeMetric, plotH, plotW]);

  const inspected =
    allPlottedPoints.find((p) => p.record.id === hoveredId) ??
    allPlottedPoints[allPlottedPoints.length - 1] ??
    null;

  const unitsToRender: GensetId[] =
    selectedUnit === "ALL"
      ? (["GS-1", "GS-2", "GS-3"] as GensetId[]).filter((u) => !hiddenUnits[u])
      : [selectedUnit];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5 lg:col-span-2">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <TrendingUp className="h-4 w-4 text-sky-600" />
            Grafik Tren Multi-Unit ({selectedUnit === "ALL" ? "3 Garis Terpisah" : GENSET_UNITS[selectedUnit].name})
          </h3>
          <p className="text-[11px] text-slate-500">
            {formatMonthLabel(selectedMonth)} • Klik legenda unit untuk
            tampilkan/sembunyikan garis
          </p>
        </div>

        <div className="flex flex-wrap gap-1">
          {TREND_METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                setTrendKey(m.key);
                setHoveredId(null);
              }}
              className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                trendKey === m.key
                  ? "bg-sky-600 text-white shadow-2xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {allPlottedPoints.length === 0 ? (
        <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
          <Activity className="mb-2 h-6 w-6 text-slate-400" />
          Belum ada data monitoring pada filter periode/unit ini.
        </div>
      ) : (
        <div>
          {inspected && (
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200/80">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor:
                      GENSET_UNITS[inspected.record.unitId].accentHex,
                  }}
                />
                <span className="font-extrabold text-slate-900">
                  {GENSET_UNITS[inspected.record.unitId].name}
                </span>
                <span className="text-slate-500">
                  {inspected.record.date} {inspected.record.time}
                </span>
                <span className="hidden text-slate-400 sm:inline">
                  • {inspected.record.shift}
                </span>
              </div>
              <div className="font-mono text-sm font-black text-slate-900 tabular-nums">
                {inspected.val.toFixed(activeMetric.decimals)}{" "}
                <span className="text-xs font-semibold text-slate-500">
                  {activeMetric.unit}
                </span>
              </div>
            </div>
          )}

          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-auto w-full overflow-visible"
          >
            {/* Gridlines */}
            {yTicks.map((tick, idx) => {
              const y =
                padT +
                plotH -
                ((tick - minY) / Math.max(0.01, maxY - minY)) * plotH;
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    x2={chartW - padR}
                    y1={y}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748b"
                    className="tabular-nums"
                  >
                    {tick.toFixed(activeMetric.decimals === 2 ? 1 : 0)}
                  </text>
                </g>
              );
            })}

            {/* Separate Line per Unit */}
            {unitsToRender.map((uid) => {
              const pts = seriesByUnit[uid] ?? [];
              if (pts.length === 0) return null;
              const color = GENSET_UNITS[uid].accentHex;
              const poly = pts
                .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                .join(" ");

              return (
                <g key={uid}>
                  {pts.length > 1 && (
                    <polyline
                      fill="none"
                      stroke={color}
                      strokeWidth="2.6"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={poly}
                    />
                  )}
                  {pts.map((p) => {
                    const isFocused = inspected?.record.id === p.record.id;
                    return (
                      <circle
                        key={p.record.id}
                        cx={p.x}
                        cy={p.y}
                        r={isFocused ? 6.2 : 4.2}
                        fill={color}
                        stroke="#ffffff"
                        strokeWidth="2"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredId(p.record.id)}
                        onClick={() => setHoveredId(p.record.id)}
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* X-axis Date Labels */}
            {allPlottedPoints.map((p, idx) => {
              const step = Math.max(1, Math.ceil(allPlottedPoints.length / 6));
              const show =
                idx === 0 ||
                idx === allPlottedPoints.length - 1 ||
                idx % step === 0;
              if (!show) return null;
              return (
                <text
                  key={`xl-${p.record.id}`}
                  x={p.x}
                  y={chartH - 10}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="#64748b"
                >
                  {p.record.date.slice(5)}
                </text>
              );
            })}
          </svg>

          {/* Interactive Unit Legend */}
          <div className="mt-2 flex flex-wrap items-center justify-end gap-2 text-[11px] font-bold">
            {(["GS-1", "GS-2", "GS-3"] as GensetId[]).map((uid) => {
              const disabled =
                selectedUnit !== "ALL"
                  ? selectedUnit !== uid
                  : hiddenUnits[uid];
              return (
                <button
                  key={uid}
                  type="button"
                  disabled={selectedUnit !== "ALL"}
                  onClick={() =>
                    setHiddenUnits((prev) => ({
                      ...prev,
                      [uid]: !prev[uid],
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ring-1 transition ${
                    disabled
                      ? "bg-slate-50 text-slate-400 ring-slate-200 line-through"
                      : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: GENSET_UNITS[uid].accentHex }}
                  />
                  {GENSET_UNITS[uid].name} ({GENSET_UNITS[uid].mode})
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
