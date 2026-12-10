"use client";

import Image from "next/image";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { GENSET_UNITS, formatMonthLabel } from "@/lib/gensetSpecs";
import { MonthlyAnalytics } from "@/types/genset";

interface MonthlyReportTabProps {
  analytics: MonthlyAnalytics;
  availableMonths: string[];
  selectedMonth: string;
  copiedMonthlyWa: boolean;
  onChangeMonth: (month: string) => void;
  onCopyMonthlyWa: () => void;
  onExportExcel: () => void;
}

export function MonthlyReportTab({
  analytics,
  availableMonths,
  selectedMonth,
  copiedMonthlyWa,
  onChangeMonth,
  onCopyMonthlyWa,
  onExportExcel,
}: MonthlyReportTabProps) {
  const monthLabel = formatMonthLabel(selectedMonth);
  const findings = analytics.sortedRecords.filter((r) => r.anomalies.length > 0);

  return (
    <div className="space-y-5">
      {/* Control Bar */}
      <section className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <label
            htmlFor="report-month"
            className="text-xs font-bold text-slate-700"
          >
            Periode Laporan:
          </label>
          <select
            id="report-month"
            value={selectedMonth}
            onChange={(e) => onChangeMonth(e.target.value)}
            className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
          >
            <option value="ALL">Semua Periode</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopyMonthlyWa}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700"
          >
            {copiedMonthlyWa ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedMonthlyWa ? "Tersalin" : "Salin Ringkasan WA"}
          </button>

          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Export Excel (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white shadow-2xs hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak / Simpan PDF
          </button>
        </div>
      </section>

      {/* Printable Executive Report Sheet */}
      <article className="print-card space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-center gap-3.5">
            <Image
              src="/adaro-logo.png"
              alt="Logo PT Adaro Jasa Tirta"
              width={844}
              height={241}
              className="h-8 w-auto object-contain"
            />
            <div className="h-9 w-px bg-slate-200" />
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                Laporan Operasional Pembangkit
              </div>
              <h2 className="text-lg font-black tracking-tight text-slate-900">
                Laporan Bulanan Monitoring Genset
              </h2>
              <p className="text-xs text-slate-500">
                PT Adaro Jasa Tirta (500 kVA Auto Sync) & Diamond Hire (550 kVA
                Manual Nonstop)
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-right ring-1 ring-slate-200">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Periode Laporan
            </div>
            <div className="text-sm font-black text-slate-900">
              {monthLabel}
            </div>
            <div className="text-[10px] text-slate-500">
              Total {analytics.totalRecords} log terverifikasi
            </div>
          </div>
        </header>

        {/* Executive Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
            <div className="text-[11px] font-semibold text-slate-500">
              Running Hours
            </div>
            <div className="mt-1 text-lg font-black text-slate-900 tabular-nums">
              {analytics.totalRunningHours.toFixed(1)} Jam
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
            <div className="text-[11px] font-semibold text-slate-500">
              Avg / Peak Beban
            </div>
            <div className="mt-1 text-lg font-black text-slate-900 tabular-nums">
              {analytics.avgKw.toFixed(1)}{" "}
              <span className="text-xs font-bold text-slate-400">
                / {analytics.peakKw.toFixed(1)} kW
              </span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
            <div className="text-[11px] font-semibold text-slate-500">
              Availability SLA
            </div>
            <div className="mt-1 text-lg font-black text-emerald-700 tabular-nums">
              {analytics.overallAvailabilityPct.toFixed(2)}%
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
            <div className="text-[11px] font-semibold text-slate-500">
              Total Refill BBM
            </div>
            <div className="mt-1 text-lg font-black text-slate-900 tabular-nums">
              {analytics.totalRefillLiters.toLocaleString("id-ID")} L
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
            <div className="text-[11px] font-semibold text-slate-500">
              Status Temuan
            </div>
            <div className="mt-1 text-lg font-black text-slate-900 tabular-nums">
              {analytics.openFindings} Open{" "}
              <span className="text-xs font-bold text-emerald-700">
                / {analytics.resolvedFindings} Done
              </span>
            </div>
          </div>
        </div>

        {/* Performance Table per Unit */}
        <div>
          <h3 className="mb-3 text-sm font-extrabold text-slate-900">
            1. Ringkasan Performa, SLA, BBM & Jadwal PM per Unit
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700">
                  <th className="px-3 py-2.5">Unit Pembangkit</th>
                  <th className="px-3 py-2.5">Pemilik & Mode</th>
                  <th className="px-3 py-2.5 text-right">Run Hrs</th>
                  <th className="px-3 py-2.5 text-right">Avg / Peak kW</th>
                  <th className="px-3 py-2.5 text-right">SLA / Downtime</th>
                  <th className="px-3 py-2.5 text-right">BBM Refill</th>
                  <th className="px-3 py-2.5 text-right">Jadwal PM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {analytics.unitStats.map((u) => (
                  <tr key={u.unitId}>
                    <td className="px-3 py-3 font-extrabold text-slate-900">
                      {u.name} ({u.kva} kVA)
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {u.owner} •{" "}
                      <span className="font-bold text-slate-800">{u.mode}</span>
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-slate-900">
                      {u.runningHours.toFixed(1)} j
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span className="font-bold text-slate-900">
                        {u.avgKw.toFixed(1)}
                      </span>{" "}
                      / {u.peakKw.toFixed(1)} kW ({u.avgLoadPct}%)
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span className="font-bold text-emerald-700">
                        {u.availabilityPct}%
                      </span>{" "}
                      <span className="text-slate-400">
                        ({u.totalDowntimeMinutes}m)
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-slate-800">
                      {u.totalRefillLiters} L{" "}
                      <span className="text-slate-400">({u.avgFuelPct}%)</span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-[11px] font-bold">
                      {u.pmStatus.nextPmTier}:{" "}
                      <span
                        className={
                          u.pmStatus.hoursRemaining <= 0
                            ? "text-rose-600"
                            : u.pmStatus.hoursRemaining <= 30
                              ? "text-amber-700"
                              : "text-emerald-700"
                        }
                      >
                        {u.pmStatus.hoursRemaining <= 0
                          ? "OVERDUE"
                          : `-${u.pmStatus.hoursRemaining}j`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Drift Summary */}
        <div>
          <h3 className="mb-3 text-sm font-extrabold text-slate-900">
            2. Ringkasan Analisa Pergeseran Angka (Drift)
          </h3>
          {analytics.driftMetrics.length === 0 ? (
            <p className="text-xs text-slate-500">
              Data belum mencukupi untuk perhitungan drift (minimal 2 record).
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {analytics.driftMetrics.map((m) => (
                <div
                  key={m.key}
                  className="rounded-xl border border-slate-200 p-3 text-xs"
                >
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    <span>{m.label}</span>
                    <span className="font-mono text-[11px]">
                      {m.delta > 0 ? `+${m.delta}` : m.delta} {m.unit}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600 tabular-nums">
                    Awal: {m.earlyAvg} → Akhir: {m.lateAvg} {m.unit}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">{m.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Findings & Visual Evidence */}
        <div>
          <h3 className="mb-3 text-sm font-extrabold text-slate-900">
            3. Daftar Temuan, Bukti Foto & Tindak Lanjut Periode Ini
          </h3>
          {findings.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs font-semibold text-emerald-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Seluruh unit beroperasi normal tanpa temuan pada periode{" "}
              {monthLabel}.
            </div>
          ) : (
            <div className="space-y-2.5">
              {findings.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-slate-900">
                      {GENSET_UNITS[r.unitId].name} ({r.mode}) — {r.date}{" "}
                      {r.time} ({r.shift}) • Operator: {r.operator || "-"}
                    </div>
                    <div className="mt-1 text-rose-700">
                      {r.anomalies.join(" • ")}
                    </div>
                    {r.notes && (
                      <div className="mt-0.5 text-slate-600">
                        Catatan: {r.notes}
                      </div>
                    )}
                    {r.resolutionNote && (
                      <div className="mt-0.5 font-medium text-emerald-700">
                        Tindak lanjut: {r.resolutionNote}
                      </div>
                    )}
                    {r.photoDataUrl && (
                      <div className="mt-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={r.photoDataUrl}
                          alt="Foto bukti temuan"
                          className="h-28 w-auto rounded-lg border border-slate-200 object-cover"
                        />
                      </div>
                    )}
                  </div>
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
                    {r.findingResolved ? "Selesai" : "Open"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Signature Footer */}
        <footer className="grid grid-cols-2 gap-6 border-t border-slate-200 pt-6 text-center text-xs text-slate-600 sm:grid-cols-3">
          <div>
            <div className="font-semibold">Dibuat Oleh,</div>
            <div className="mt-12 border-t border-slate-300 pt-1 font-bold text-slate-900">
              Operator / Teknisi Pembangkit
            </div>
          </div>
          <div>
            <div className="font-semibold">Diperiksa Oleh,</div>
            <div className="mt-12 border-t border-slate-300 pt-1 font-bold text-slate-900">
              Supervisor Operasional WTP
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <div className="font-semibold">Disetujui Oleh,</div>
            <div className="mt-12 border-t border-slate-300 pt-1 font-bold text-slate-900">
              Site Manager — PT Adaro Jasa Tirta
            </div>
          </div>
        </footer>
      </article>
    </div>
  );
}
