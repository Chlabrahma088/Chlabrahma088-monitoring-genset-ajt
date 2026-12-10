"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  Flame,
  Fuel,
  Gauge,
  Lock,
  Minus,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { MultiUnitTrendChart } from "@/components/MultiUnitTrendChart";
import { GENSET_UNITS, formatMonthLabel } from "@/lib/gensetSpecs";
import { GensetId, MonthlyAnalytics, UserRole } from "@/types/genset";

interface AnalyticsDashboardTabProps {
  analytics: MonthlyAnalytics;
  availableMonths: string[];
  selectedMonth: string;
  selectedUnit: "ALL" | GensetId;
  userRole: UserRole;
  onChangeMonth: (month: string) => void;
  onChangeUnit: (unit: "ALL" | GensetId) => void;
  onToggleFindingStatus: (id: string) => void;
  onRequestSupervisor: () => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onGoToLogs: () => void;
}

export function AnalyticsDashboardTab({
  analytics,
  availableMonths,
  selectedMonth,
  selectedUnit,
  userRole,
  onChangeMonth,
  onChangeUnit,
  onToggleFindingStatus,
  onRequestSupervisor,
  onExportExcel,
  onExportCsv,
  onGoToLogs,
}: AnalyticsDashboardTabProps) {
  const [findingFilter, setFindingFilter] = useState<
    "ALL" | "OPEN" | "RESOLVED"
  >("ALL");
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  const findingsList = useMemo(() => {
    const base = analytics.sortedRecords
      .filter((r) => r.anomalies.length > 0)
      .reverse();
    if (findingFilter === "OPEN") return base.filter((r) => !r.findingResolved);
    if (findingFilter === "RESOLVED")
      return base.filter((r) => r.findingResolved);
    return base;
  }, [analytics.sortedRecords, findingFilter]);

  const maxUnitKw = Math.max(
    1,
    ...analytics.unitStats.map((u) => Math.max(u.peakKw, u.ratedKw))
  );

  return (
    <div className="space-y-5">
      {/* Photo Lightbox Modal */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="relative max-h-[88vh] max-w-3xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="absolute top-3 right-3 rounded-full bg-slate-950/80 p-1.5 text-white hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxPhoto}
              alt="Foto bukti temuan"
              className="max-h-[84vh] w-auto object-contain"
            />
          </div>
        </div>
      )}

      {/* Filter & Export Toolbar */}
      <section className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label
              htmlFor="dashboard-month"
              className="text-xs font-bold text-slate-600"
            >
              Periode:
            </label>
            <select
              id="dashboard-month"
              value={selectedMonth}
              onChange={(e) => onChangeMonth(e.target.value)}
              className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">Semua Periode</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(["ALL", "GS-1", "GS-2", "GS-3"] as const).map((uid) => {
              const active = selectedUnit === uid;
              return (
                <button
                  key={uid}
                  type="button"
                  onClick={() => onChangeUnit(uid)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "text-slate-600 hover:bg-white"
                  }`}
                >
                  {uid === "ALL" ? "Semua Unit" : GENSET_UNITS[uid].name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={onGoToLogs}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <Database className="h-3.5 w-3.5" />
            Data Mentah
          </button>
        </div>
      </section>

      {/* 6 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Running Hours</span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-1.5 text-xl font-black text-slate-900 tabular-nums">
            {analytics.totalRunningHours.toFixed(1)}{" "}
            <span className="text-xs font-bold text-slate-400">Jam</span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">
            Dari {analytics.totalRecords} log
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Rata-rata Beban</span>
            <Zap className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-1.5 text-xl font-black text-slate-900 tabular-nums">
            {analytics.avgKw.toFixed(1)}{" "}
            <span className="text-xs font-bold text-slate-400">kW</span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
            Peak {analytics.peakKw.toFixed(1)} kW
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Load Factor</span>
            <Gauge className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-xl font-black text-slate-900 tabular-nums">
            {analytics.avgLoadFactor.toFixed(1)}
            <span className="text-xs font-bold text-slate-400">%</span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">
            Kapasitas PF 0.8
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Availability SLA</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-xl font-black text-slate-900 tabular-nums">
            {analytics.overallAvailabilityPct.toFixed(1)}
            <span className="text-xs font-bold text-slate-400">%</span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
            Downtime {analytics.totalDowntimeMinutes} mnt
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>BBM & Refill</span>
            <Fuel className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-xl font-black text-slate-900 tabular-nums">
            {analytics.totalRefillLiters.toLocaleString("id-ID")}{" "}
            <span className="text-xs font-bold text-slate-400">L</span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
            Avg tangki {analytics.avgFuelPct}%
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Temuan / Anomali</span>
            <AlertTriangle
              className={`h-4 w-4 ${
                analytics.openFindings > 0
                  ? "text-rose-600"
                  : "text-emerald-600"
              }`}
            />
          </div>
          <div className="mt-1.5 text-xl font-black text-slate-900 tabular-nums">
            {analytics.totalFindings}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold">
            <span className="text-rose-600">{analytics.openFindings} Open</span>
            <span className="text-slate-300">•</span>
            <span className="text-emerald-600">
              {analytics.resolvedFindings} Done
            </span>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Multi-Line Trend Chart */}
        <MultiUnitTrendChart
          sortedRecords={analytics.sortedRecords}
          selectedMonth={selectedMonth}
          selectedUnit={selectedUnit}
        />

        {/* Unit Load, SLA & PM Comparison Panel */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div className="mb-4">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <BarChart3 className="h-4 w-4 text-amber-600" />
              Performa, SLA & PM per Unit
            </h3>
            <p className="text-[11px] text-slate-500">
              Beban, availability, BBM & sisa jam preventive maintenance
            </p>
          </div>

          <div className="space-y-3.5">
            {analytics.unitStats.map((u) => {
              const spec = GENSET_UNITS[u.unitId];
              const avgW = Math.min(100, (u.avgKw / maxUnitKw) * 100);
              const peakW = Math.min(100, (u.peakKw / maxUnitKw) * 100);
              return (
                <div
                  key={u.unitId}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-slate-900">
                        {u.name} ({u.kva} kVA)
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {u.owner} • SLA{" "}
                        <strong className="text-slate-800">
                          {u.availabilityPct}%
                        </strong>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-sm font-black text-slate-900">
                        {u.avgKw.toFixed(1)} kW
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500">
                        Peak {u.peakKw.toFixed(1)} ({u.avgLoadPct}%)
                      </div>
                    </div>
                  </div>

                  <div className="relative mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="absolute inset-y-0 left-0 rounded-full opacity-30 transition-all"
                      style={{
                        width: `${peakW}%`,
                        backgroundColor: spec.accentHex,
                      }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 rounded-full transition-all"
                      style={{
                        width: `${avgW}%`,
                        backgroundColor: spec.accentHex,
                      }}
                    />
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10px] font-semibold text-slate-600 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Flame className="h-3 w-3 text-orange-500" />
                      {u.avgTemp}°C / {u.avgOil} kPa
                    </span>
                    <span>
                      {u.pmStatus.nextPmTier}:{" "}
                      <strong
                        className={
                          u.pmStatus.hoursRemaining <= 0
                            ? "text-rose-600"
                            : u.pmStatus.hoursRemaining <= 30
                              ? "text-amber-700"
                              : "text-emerald-700"
                        }
                      >
                        {u.pmStatus.hoursRemaining <= 0
                          ? "Overdue!"
                          : `${u.pmStatus.hoursRemaining} j`}
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Analisa Pergeseran Angka (Drift & Trend Analysis) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Analisa Pergeseran Angka (Drift & Trend Analysis)
            </h3>
            <p className="text-xs text-slate-500">
              Membandingkan rata-rata paruh awal vs paruh akhir periode untuk
              deteksi dini degradasi performa engine & generator.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700">
            Sampel: {analytics.totalRecords} record
          </span>
        </div>

        {analytics.driftMetrics.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
            Minimal diperlukan <strong>2 record pencatatan</strong> pada periode
            terpilih untuk menghitung pergeseran angka (drift analysis).
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {analytics.driftMetrics.map((m) => {
              const toneStyles =
                m.severity === "critical"
                  ? "border-rose-200 bg-rose-50/70"
                  : m.severity === "warning"
                    ? "border-amber-200 bg-amber-50/70"
                    : "border-slate-200 bg-slate-50/60";
              const pillStyles =
                m.severity === "critical"
                  ? "bg-rose-600 text-white"
                  : m.severity === "warning"
                    ? "bg-amber-500 text-white"
                    : "bg-emerald-100 text-emerald-800";

              return (
                <div
                  key={m.key}
                  className={`rounded-xl border p-3.5 ${toneStyles}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      {m.label}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${pillStyles}`}
                    >
                      {m.severity === "critical"
                        ? "Kritis"
                        : m.severity === "warning"
                          ? "Waspada"
                          : "Stabil"}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-baseline justify-between gap-2 tabular-nums">
                    <div className="text-xs text-slate-600">
                      <span className="font-semibold">{m.earlyAvg}</span>
                      <span className="mx-1.5 text-slate-400">→</span>
                      <span className="text-sm font-black text-slate-900">
                        {m.lateAvg} {m.unit}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-0.5 font-mono text-xs font-extrabold ${
                        m.direction === "up"
                          ? m.severity === "normal"
                            ? "text-sky-700"
                            : "text-rose-700"
                          : m.direction === "down"
                            ? m.severity === "normal"
                              ? "text-emerald-700"
                              : "text-amber-700"
                            : "text-slate-500"
                      }`}
                    >
                      {m.direction === "up" ? (
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      ) : m.direction === "down" ? (
                        <ArrowDownRight className="h-3.5 w-3.5" />
                      ) : (
                        <Minus className="h-3.5 w-3.5" />
                      )}
                      {m.delta > 0 ? `+${m.delta}` : m.delta} {m.unit} (
                      {m.pctChange > 0 ? `+${m.pctChange}%` : `${m.pctChange}%`}
                      )
                    </span>
                  </div>

                  <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
                    {m.summary}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Rekap Temuan & Anomali Parameter + Foto Bukti */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Rekap Temuan, Bukti Foto & Anomali Parameter
            </h3>
            <p className="text-xs text-slate-500">
              Penutupan status temuan (Resolved) hanya tersedia pada Mode
              Supervisor
            </p>
          </div>
          <select
            value={findingFilter}
            onChange={(e) =>
              setFindingFilter(e.target.value as "ALL" | "OPEN" | "RESOLVED")
            }
            className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:border-sky-500 focus:outline-none"
          >
            <option value="ALL">Semua Status ({analytics.totalFindings})</option>
            <option value="OPEN">
              Open / Belum Selesai ({analytics.openFindings})
            </option>
            <option value="RESOLVED">
              Resolved / Selesai ({analytics.resolvedFindings})
            </option>
          </select>
        </div>

        {findingsList.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 p-6 text-center">
            <ShieldCheck className="mb-2 h-6 w-6 text-emerald-600" />
            <p className="text-xs font-bold text-emerald-900">
              Tidak ada temuan atau anomali pada filter ini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                  <th className="px-3 py-2.5">Waktu & Shift</th>
                  <th className="px-3 py-2.5">Unit</th>
                  <th className="px-3 py-2.5">Detail Temuan & Bukti Foto</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {findingsList.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] font-semibold text-slate-700">
                      {r.date} {r.time}
                      <div className="font-sans text-[10px] font-normal text-slate-400">
                        {r.shift} • {r.operator || "-"}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <div className="font-extrabold text-slate-900">
                        {GENSET_UNITS[r.unitId].name}
                      </div>
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          r.mode === "AUTO"
                            ? "bg-sky-50 text-sky-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {r.mode}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {r.anomalies.map((a) => (
                          <span
                            key={a}
                            className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200"
                          >
                            {a}
                          </span>
                        ))}
                      </div>
                      {r.notes && (
                        <p className="mt-1 text-[11px] text-slate-600">
                          Catatan: {r.notes}
                        </p>
                      )}
                      {r.resolutionNote && (
                        <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
                          Tindak Lanjut: {r.resolutionNote}
                        </p>
                      )}
                      {r.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxPhoto(r.photoDataUrl ?? null)}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 hover:bg-sky-50"
                        >
                          <Camera className="h-3.5 w-3.5" />
                          Lihat Foto Bukti
                        </button>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          r.findingResolved
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {r.findingResolved ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {r.findingResolved ? "Resolved" : "Open"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      {userRole === "supervisor" ? (
                        <button
                          type="button"
                          onClick={() => onToggleFindingStatus(r.id)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                            r.findingResolved
                              ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                              : "bg-emerald-600 text-white hover:bg-emerald-700"
                          }`}
                        >
                          {r.findingResolved
                            ? "Buka Kembali"
                            : "Tandai Selesai"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onRequestSupervisor}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-500 hover:bg-slate-100"
                        >
                          <Lock className="h-3 w-3" />
                          Supervisor
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
