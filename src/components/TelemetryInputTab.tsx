"use client";

import { ChangeEvent, useRef, useState } from "react";
import {
  AlertTriangle,
  BatteryCharging,
  Calculator,
  Camera,
  Check,
  ClipboardCheck,
  Clock,
  Copy,
  Fuel,
  Gauge,
  Info,
  Minus,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  User,
  Wrench,
  Zap,
} from "lucide-react";
import { SingleLineDiagram } from "@/components/SingleLineDiagram";
import { SemiGauge } from "@/components/SemiGauge";
import {
  EQUIPMENT_ITEMS,
  GENSET_UNITS,
  SHIFT_OPTIONS,
  calculateAmpAvg,
  calculateAmpUnbalancePct,
  calculateLoadPct,
  calculateVoltAvg,
  detectShiftFromTime,
  estimateFuelBurnLph,
  getBattBadge,
  getFreqBadge,
  getFuelBadge,
  getLoadBadge,
  getOilBadge,
  getRpmBadge,
  getTempBadge,
  getVoltBadge,
} from "@/lib/gensetSpecs";
import { compressImageFile } from "@/lib/imageUtils";
import {
  BadgeTone,
  EquipmentCheckKey,
  GensetFormState,
  GensetId,
  PmStatus,
  PowerFactorType,
  ShiftName,
  UnitThresholds,
  UserRole,
} from "@/types/genset";

const BADGE_CLASSES: Record<BadgeTone, string> = {
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  sky: "bg-sky-50 text-sky-700 ring-sky-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  rose: "bg-rose-50 text-rose-700 ring-rose-200",
};

interface TelemetryInputTabProps {
  form: GensetFormState;
  effectiveKw: number;
  anomalies: string[];
  lastHm: number;
  unitThreshold: UnitThresholds;
  pmList: PmStatus[];
  userRole: UserRole;
  simulating: boolean;
  copiedWa: boolean;
  onToggleSimulation: () => void;
  onSelectUnit: (unitId: GensetId) => void;
  onChangeField: <K extends keyof GensetFormState>(
    key: K,
    value: GensetFormState[K]
  ) => void;
  onToggleEquipment: (key: EquipmentCheckKey) => void;
  onSetAllEquipmentNormal: () => void;
  onMarkPmCompleted: (unitId: GensetId) => void;
  onResetForm: () => void;
  onCopyWa: () => void;
  onSaveRecord: () => void;
  onNotify: (msg: string) => void;
}

export function TelemetryInputTab({
  form,
  effectiveKw,
  anomalies,
  lastHm,
  unitThreshold,
  pmList,
  userRole,
  simulating,
  copiedWa,
  onToggleSimulation,
  onSelectUnit,
  onChangeField,
  onToggleEquipment,
  onSetAllEquipmentNormal,
  onMarkPmCompleted,
  onResetForm,
  onCopyWa,
  onSaveRecord,
  onNotify,
}: TelemetryInputTabProps) {
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState(false);

  const spec = GENSET_UNITS[form.unitId];
  const isAuto = spec.mode === "AUTO";

  const voltAvg = calculateVoltAvg(form.voltR, form.voltS, form.voltT);
  const ampAvg = calculateAmpAvg(form.ampR, form.ampS, form.ampT);
  const ampUnbal = calculateAmpUnbalancePct(form.ampR, form.ampS, form.ampT);
  const loadPct = calculateLoadPct(effectiveKw, form.unitId);
  const estFuelLph = estimateFuelBurnLph(effectiveKw);

  const eqNormalCount = EQUIPMENT_ITEMS.filter(
    (item) => form.equipment[item.key]
  ).length;
  const eqPct = Math.round((eqNormalCount / EQUIPMENT_ITEMS.length) * 100);

  const voltBadge = getVoltBadge(voltAvg, unitThreshold);
  const loadBadge = getLoadBadge(loadPct);
  const freqBadge = getFreqBadge(form.freq, unitThreshold);
  const oilBadge = getOilBadge(form.oilPressure, unitThreshold);
  const tempBadge = getTempBadge(form.temp, unitThreshold);
  const rpmBadge = getRpmBadge(form.rpm, unitThreshold);
  const battBadge = getBattBadge(form.batteryVdc, unitThreshold);
  const fuelBadge = getFuelBadge(form.fuelLevelPct, unitThreshold);

  const hmDelta = Number((form.hourMeter - lastHm).toFixed(1));
  const hmWarning = form.hourMeter < lastHm;

  const parseNumInput = (val: string, fallback: number) => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  };

  const stepVal = (
    key: keyof GensetFormState,
    current: number,
    delta: number,
    min: number,
    max: number,
    decimals: number
  ) => {
    const next = Number(
      Math.min(max, Math.max(min, current + delta)).toFixed(decimals)
    );
    onChangeField(key, next as GensetFormState[typeof key]);
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingPhoto(true);
    try {
      const dataUrl = await compressImageFile(file);
      onChangeField("photoDataUrl", dataUrl);
      onNotify("Foto bukti lapangan berhasil dilampirkan & dikompresi.");
    } catch {
      onNotify("Gagal memproses file foto.");
    } finally {
      setCompressingPhoto(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-5">
      {/* Interactive 3D Single Line Diagram */}
      <SingleLineDiagram
        activeUnit={form.unitId}
        onSelectUnit={onSelectUnit}
        effectiveKw={effectiveKw}
        loadPct={loadPct}
        voltAvg={voltAvg}
        freq={form.freq}
        anomalyCount={anomalies.length}
        simulating={simulating}
        onToggleSimulation={onToggleSimulation}
      />

      {/* PM Countdown Readiness Strip (PM 250 / 500 / 1000 Jam) */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {pmList.map((pm) => {
          const u = GENSET_UNITS[pm.unitId];
          const barColor =
            pm.tone === "rose"
              ? "bg-rose-500"
              : pm.tone === "amber"
                ? "bg-amber-500"
                : "bg-emerald-500";
          return (
            <div
              key={pm.unitId}
              className={`rounded-2xl border p-3.5 shadow-2xs ${
                pm.tone === "rose"
                  ? "border-rose-200 bg-rose-50/60"
                  : pm.tone === "amber"
                    ? "border-amber-200 bg-amber-50/50"
                    : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: u.accentHex }}
                  />
                  <span className="text-xs font-extrabold text-slate-900">
                    {u.name} • {pm.nextPmTier}
                  </span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 tabular-nums ${BADGE_CLASSES[pm.tone]}`}
                >
                  {pm.hoursRemaining <= 0
                    ? `Overdue ${Math.abs(pm.hoursRemaining)} j`
                    : `Sisa ${pm.hoursRemaining} Jam`}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all ${barColor}`}
                  style={{ width: `${pm.progressPct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[10px] font-semibold text-slate-500 tabular-nums">
                <span>
                  HM {pm.currentHm.toFixed(1)} / Target {pm.nextServiceHm} Jam
                </span>
                {userRole === "supervisor" ? (
                  <button
                    type="button"
                    onClick={() => onMarkPmCompleted(pm.unitId)}
                    className="font-bold text-sky-700 hover:underline"
                  >
                    Catat PM Selesai
                  </button>
                ) : (
                  <span>Interval {pm.intervalHours} j</span>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Langkah 1: Sistem Operasi & Unit Pembangkit */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
              Alur Flowchart — Langkah 1
            </span>
            <h2 className="text-sm font-extrabold text-slate-900 sm:text-base">
              Pilih Sistem Operasi & Unit Pembangkit
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800 ring-1 ring-slate-200">
            <Zap className="h-3.5 w-3.5 text-sky-600" />
            {spec.name} ({spec.kva} kVA • {spec.owner})
          </span>
        </div>

        <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              if (!isAuto) onSelectUnit("GS-1");
            }}
            className={`rounded-xl border p-3.5 text-left transition ${
              isAuto
                ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-200"
                : "border-slate-200 bg-slate-50/60 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                CABANG AUTO
              </span>
              {isAuto && (
                <span className="text-[11px] font-bold text-sky-700">
                  ● Aktif
                </span>
              )}
            </div>
            <div className="mt-2 text-sm font-extrabold text-slate-900">
              Auto Synchronize (Setiap 6 Jam)
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Genset 1 & Genset 2 (500 kVA — Adaro Jasa Tirta) • Termasuk
              Battery VDC & input Beban kW langsung.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectUnit("GS-3")}
            className={`rounded-xl border p-3.5 text-left transition ${
              !isAuto
                ? "border-amber-500 bg-amber-50/70 ring-2 ring-amber-200"
                : "border-slate-200 bg-slate-50/60 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-amber-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                CABANG MANUAL
              </span>
              {!isAuto && (
                <span className="text-[11px] font-bold text-amber-700">
                  ● Aktif
                </span>
              )}
            </div>
            <div className="mt-2 text-sm font-extrabold text-slate-900">
              Manual Operation Nonstop
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Genset 3 (550 kVA — Diamond Hire) • Beban kW dihitung otomatis
              dari rata-rata arus 3-phase (tanpa Battery VDC).
            </p>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {(["GS-1", "GS-2", "GS-3"] as GensetId[]).map((uid) => {
            const u = GENSET_UNITS[uid];
            const active = form.unitId === uid;
            return (
              <button
                key={uid}
                type="button"
                onClick={() => onSelectUnit(uid)}
                className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition active:scale-[0.99] ${
                  active
                    ? uid === "GS-3"
                      ? "border-amber-500 bg-amber-50 text-slate-900 shadow-2xs"
                      : "border-sky-600 bg-sky-50 text-slate-900 shadow-2xs"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <div>
                  <div className="text-sm font-extrabold">
                    {u.name} — {u.kva} kVA
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Milik: {u.owner} • {u.mode}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                    active
                      ? uid === "GS-3"
                        ? "bg-amber-600 text-white"
                        : "bg-sky-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {active ? "AKTIF" : "PILIH"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Identitas Pencatatan, Shift & Downtime */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <Clock className="h-4 w-4 text-sky-600" />
          <h3 className="text-sm font-extrabold text-slate-900">
            Identitas Pencatatan, Shift & Status Operasi
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="input-date"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              Tanggal
            </label>
            <input
              id="input-date"
              type="date"
              value={form.date}
              onChange={(e) => onChangeField("date", e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="input-time"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              Jam (WITA)
            </label>
            <input
              id="input-time"
              type="time"
              value={form.time}
              onChange={(e) => {
                onChangeField("time", e.target.value);
                onChangeField("shift", detectShiftFromTime(e.target.value));
              }}
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="input-shift"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              Shift Kerja
            </label>
            <select
              id="input-shift"
              value={form.shift}
              onChange={(e) =>
                onChangeField("shift", e.target.value as ShiftName)
              }
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            >
              {SHIFT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="input-operator"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              Nama Operator / Teknisi
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="input-operator"
                type="text"
                placeholder="Contoh: Budi Santoso"
                value={form.operator}
                onChange={(e) => onChangeField("operator", e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 pr-3 pl-9 text-xs font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="input-downtime"
              className="mb-1 block text-xs font-bold text-slate-700"
            >
              Downtime / Stop (Menit)
            </label>
            <input
              id="input-downtime"
              type="number"
              min={0}
              max={1440}
              value={form.downtimeMinutes}
              onChange={(e) =>
                onChangeField(
                  "downtimeMinutes",
                  Math.max(0, Math.round(parseNumInput(e.target.value, 0)))
                )
              }
              className={`h-10 w-full rounded-xl border px-3 text-xs font-extrabold tabular-nums focus:outline-none ${
                form.downtimeMinutes > 0
                  ? "border-rose-400 bg-rose-50 text-rose-900"
                  : "border-slate-300 bg-slate-50 text-slate-900 focus:border-sky-500 focus:bg-white"
              }`}
            />
          </div>
        </div>
      </section>

      {/* 3-Column Monitoring Form */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* KELOMPOK 1: PENGECEKAN EQUIPMENT + FOTO BUKTI */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                <ClipboardCheck className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Kelompok 1
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Pengecekan Equipment
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onSetAllEquipmentNormal}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Semua Normal
            </button>
          </div>

          <div className="mb-3.5 rounded-xl bg-slate-900 px-3.5 py-3 text-white">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Equipment Health
                </div>
                <div className="mt-0.5 text-sm font-extrabold tabular-nums">
                  {eqNormalCount} / {EQUIPMENT_ITEMS.length} NORMAL ({eqPct}%)
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {EQUIPMENT_ITEMS.map((item) => (
                  <span
                    key={item.key}
                    title={item.label}
                    className={`h-2.5 w-2.5 rounded-full ${
                      form.equipment[item.key]
                        ? "bg-emerald-400"
                        : "bg-rose-500 ring-2 ring-rose-300/40"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {EQUIPMENT_ITEMS.map((item) => {
              const isNormal = form.equipment[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onToggleEquipment(item.key)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] ${
                    isNormal
                      ? "border-slate-200 bg-slate-50/70 hover:border-slate-300"
                      : "border-rose-300 bg-rose-50/90"
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-xs font-bold text-slate-800">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        isNormal ? "bg-emerald-500" : "bg-rose-500"
                      }`}
                    />
                    {item.label}
                  </span>
                  <span
                    className={`rounded-lg px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                      isNormal
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-600 text-white"
                    }`}
                  >
                    {isNormal ? "NORMAL" : "TEMUAN"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Foto Bukti Temuan / Inspeksi */}
          <div className="mt-4">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="hidden"
            />
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Foto Bukti Temuan / Inspeksi
              </span>
              {form.photoDataUrl && (
                <button
                  type="button"
                  onClick={() => onChangeField("photoDataUrl", null)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline"
                >
                  <Trash2 className="h-3 w-3" /> Hapus
                </button>
              )}
            </div>

            {form.photoDataUrl ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.photoDataUrl}
                  alt="Foto bukti temuan lapangan"
                  className="h-36 w-full object-cover"
                />
              </div>
            ) : (
              <button
                type="button"
                disabled={compressingPhoto}
                onClick={() => photoInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs font-bold text-slate-600 transition hover:border-sky-400 hover:bg-sky-50/50 hover:text-sky-700"
              >
                <Camera className="h-4 w-4" />
                {compressingPhoto
                  ? "Mengompresi foto..."
                  : "Ambil / Unggah Foto Bukti (Opsional)"}
              </button>
            )}
          </div>

          <div className="mt-3.5 flex-1">
            <label
              htmlFor="equipment-notes"
              className="mb-1.5 block text-xs font-bold text-slate-700"
            >
              Catatan Temuan Lapangan (Opsional)
            </label>
            <textarea
              id="equipment-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => onChangeField("notes", e.target.value)}
              placeholder="Tulis temuan kebocoran, getaran, atau tindakan perbaikan..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>
        </section>

        {/* KELOMPOK 2: PARAMETER GENERATOR */}
        <section className="flex flex-col space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-200">
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Kelompok 2
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Parameter Generator
                </h3>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 tabular-nums ${BADGE_CLASSES[loadBadge.tone]}`}
            >
              Load: {loadPct.toFixed(1)}%
            </span>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                Volt RSTN (V)
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 tabular-nums ${BADGE_CLASSES[voltBadge.tone]}`}
              >
                Avg: {voltAvg.toFixed(1)} V
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { key: "voltR", label: "R-S", bar: "bg-rose-500" },
                  { key: "voltS", label: "S-T", bar: "bg-amber-400" },
                  { key: "voltT", label: "T-R", bar: "bg-sky-500" },
                  { key: "voltN", label: "R-N", bar: "bg-slate-400" },
                ] as const
              ).map((v) => (
                <div key={v.key}>
                  <label className="mb-1 block text-[10px] font-bold text-slate-500">
                    {v.label} (V)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={form[v.key]}
                    onChange={(e) =>
                      onChangeField(
                        v.key,
                        parseNumInput(e.target.value, form[v.key])
                      )
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-center text-xs font-extrabold text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
                  />
                  <div className={`mt-1 h-1 w-full rounded-full ${v.bar}`} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-bold text-slate-800">
                Ampere RSTN (A)
              </span>
              <div className="flex items-center gap-1.5 text-[10px] font-bold tabular-nums">
                <span
                  className={`rounded-full px-2 py-0.5 ring-1 ${
                    ampUnbal > 10
                      ? BADGE_CLASSES.rose
                      : ampUnbal > 5
                        ? BADGE_CLASSES.amber
                        : BADGE_CLASSES.emerald
                  }`}
                >
                  Unbal: {ampUnbal.toFixed(1)}%
                </span>
                <span className="text-slate-600">
                  Avg: {ampAvg.toFixed(1)} A
                </span>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { key: "ampR", label: "R (A)" },
                  { key: "ampS", label: "S (A)" },
                  { key: "ampT", label: "T (A)" },
                  { key: "ampN", label: "N (A)" },
                ] as const
              ).map((a) => (
                <div key={a.key}>
                  <label className="mb-1 block text-[10px] font-bold text-slate-500">
                    {a.label}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={form[a.key]}
                    onChange={(e) =>
                      onChangeField(
                        a.key,
                        parseNumInput(e.target.value, form[a.key])
                      )
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-center text-xs font-extrabold text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              spec.kwMode === "formula"
                ? "border-amber-300 bg-amber-50/50"
                : "border-slate-200/90 bg-slate-50/70"
            }`}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                Beban Aktif (kW)
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                  spec.kwMode === "formula"
                    ? "bg-amber-600 text-white"
                    : "bg-sky-100 text-sky-800"
                }`}
              >
                {spec.kwMode === "formula" && (
                  <Calculator className="h-3 w-3" />
                )}
                {spec.kwMode === "formula"
                  ? "AUTO 3-PHASE FORMULA"
                  : "INPUT LANGSUNG"}
              </span>
            </div>

            <div className="grid grid-cols-[124px_1fr] items-center gap-3">
              <SemiGauge
                value={effectiveKw}
                min={0}
                max={spec.ratedKw}
                displayValue={`${effectiveKw.toFixed(1)} kW`}
                subLabel={`${loadPct.toFixed(1)}% CAP`}
                tone={loadBadge.tone}
              />

              {spec.kwMode === "direct" ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => stepVal("kw", form.kw, -5, 0, 450, 1)}
                      aria-label="Kurangi beban kW"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 active:scale-95"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min={0}
                      max={500}
                      value={form.kw}
                      onChange={(e) =>
                        onChangeField(
                          "kw",
                          parseNumInput(e.target.value, form.kw)
                        )
                      }
                      className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-center text-sm font-extrabold text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => stepVal("kw", form.kw, 5, 0, 450, 1)}
                      aria-label="Tambah beban kW"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 active:scale-95"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={450}
                    step={1}
                    value={Math.min(450, Math.max(0, form.kw))}
                    onChange={(e) =>
                      onChangeField("kw", parseNumInput(e.target.value, form.kw))
                    }
                    className="genset-slider w-full"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-center font-mono text-base font-black text-amber-900 tabular-nums">
                    {effectiveKw.toFixed(1)} kW
                  </div>
                  <p className="font-mono text-[10px] leading-relaxed text-amber-900/90">
                    (√3 × {voltAvg.toFixed(1)}V × {ampAvg.toFixed(1)}A ×{" "}
                    {form.pf.toFixed(2)}) / 1000
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
              <div className="mb-1.5 flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-800">
                  Frequency (Hz)
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${BADGE_CLASSES[freqBadge.tone]}`}
                >
                  {freqBadge.label}
                </span>
              </div>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={form.freq}
                onChange={(e) =>
                  onChangeField("freq", parseNumInput(e.target.value, form.freq))
                }
                className="mb-2 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-center text-sm font-extrabold text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
              />
              <input
                type="range"
                min={48}
                max={52}
                step={0.05}
                value={Math.min(52, Math.max(48, form.freq))}
                onChange={(e) =>
                  onChangeField("freq", parseNumInput(e.target.value, form.freq))
                }
                className="genset-slider w-full"
              />
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
              <div className="mb-1.5 flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-800">
                  Power Factor
                </span>
                <span className="text-[11px] font-bold text-sky-700 tabular-nums">
                  {form.pf.toFixed(2)} {form.pfType}
                </span>
              </div>
              <div className="mb-2 flex items-center gap-1.5">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0.5}
                  max={1}
                  step="0.01"
                  value={form.pf}
                  onChange={(e) =>
                    onChangeField(
                      "pf",
                      Math.min(
                        1,
                        Math.max(0.5, parseNumInput(e.target.value, form.pf))
                      )
                    )
                  }
                  className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-center text-sm font-extrabold text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
                />
                <select
                  value={form.pfType}
                  onChange={(e) =>
                    onChangeField("pfType", e.target.value as PowerFactorType)
                  }
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-800 focus:border-sky-500 focus:outline-none"
                >
                  <option value="Lg">Lg</option>
                  <option value="Ld">Ld</option>
                </select>
              </div>
              <input
                type="range"
                min={0.6}
                max={1}
                step={0.01}
                value={Math.min(1, Math.max(0.6, form.pf))}
                onChange={(e) =>
                  onChangeField("pf", parseNumInput(e.target.value, form.pf))
                }
                className="genset-slider w-full"
              />
            </div>
          </div>

          {/* Fuel / BBM Tracking Card */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Fuel className="h-3.5 w-3.5 text-amber-600" />
                Tracking BBM (Solar)
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${BADGE_CLASSES[fuelBadge.tone]}`}
              >
                {fuelBadge.label} • Est. ~{estFuelLph} L/j
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[10px] font-bold text-slate-500">
                  Level Tangki (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.fuelLevelPct}
                  onChange={(e) =>
                    onChangeField(
                      "fuelLevelPct",
                      Math.min(100, Math.max(0, parseNumInput(e.target.value, 75)))
                    )
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-center text-sm font-extrabold text-slate-900 tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold text-slate-500">
                  Refill Solar (Liter)
                </label>
                <input
                  type="number"
                  min={0}
                  step="10"
                  value={form.fuelRefillLiters}
                  onChange={(e) =>
                    onChangeField(
                      "fuelRefillLiters",
                      Math.max(0, parseNumInput(e.target.value, 0))
                    )
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-center text-sm font-extrabold text-slate-900 tabular-nums"
                />
              </div>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all ${
                  form.fuelLevelPct <= 15
                    ? "bg-rose-500"
                    : form.fuelLevelPct <= unitThreshold.fuelLowPct
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                }`}
                style={{ width: `${form.fuelLevelPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* KELOMPOK 3: PARAMETER ENGINE */}
        <section className="flex flex-col space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                <Wrench className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Kelompok 3
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Parameter Engine
                </h3>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              {spec.hasBatteryVdc ? "5 Parameter" : "4 Parameter (Manual)"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
              <div className="mb-1 text-center text-xs font-bold text-slate-800">
                Oil Pressure (kPa)
              </div>
              <SemiGauge
                value={form.oilPressure}
                min={100}
                max={550}
                displayValue={`${form.oilPressure} kPa`}
                subLabel={oilBadge.label}
                tone={oilBadge.tone}
              />
              <input
                type="number"
                inputMode="numeric"
                step="5"
                value={form.oilPressure}
                onChange={(e) =>
                  onChangeField(
                    "oilPressure",
                    parseNumInput(e.target.value, form.oilPressure)
                  )
                }
                className="mt-2 mb-2 h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-center text-sm font-extrabold text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
              />
              <input
                type="range"
                min={100}
                max={550}
                step={5}
                value={Math.min(550, Math.max(100, form.oilPressure))}
                onChange={(e) =>
                  onChangeField(
                    "oilPressure",
                    parseNumInput(e.target.value, form.oilPressure)
                  )
                }
                className="genset-slider w-full"
              />
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
              <div className="mb-1 text-center text-xs font-bold text-slate-800">
                Temp (°Celcius)
              </div>
              <SemiGauge
                value={form.temp}
                min={40}
                max={115}
                displayValue={`${form.temp.toFixed(1)} °C`}
                subLabel={tempBadge.label}
                tone={tempBadge.tone}
              />
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                value={form.temp}
                onChange={(e) =>
                  onChangeField(
                    "temp",
                    parseNumInput(e.target.value, form.temp)
                  )
                }
                className="mt-2 mb-2 h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-center text-sm font-extrabold text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
              />
              <input
                type="range"
                min={40}
                max={115}
                step={0.5}
                value={Math.min(115, Math.max(40, form.temp))}
                onChange={(e) =>
                  onChangeField(
                    "temp",
                    parseNumInput(e.target.value, form.temp)
                  )
                }
                className="genset-slider w-full"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Gauge className="h-3.5 w-3.5 text-slate-500" />
                Engine Speed (RPM)
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${BADGE_CLASSES[rpmBadge.tone]}`}
              >
                {rpmBadge.label}
              </span>
            </div>
            <div className="mb-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepVal("rpm", form.rpm, -10, 1200, 1700, 0)}
                aria-label="Kurangi RPM"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 active:scale-95"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="number"
                inputMode="numeric"
                step="5"
                value={form.rpm}
                onChange={(e) =>
                  onChangeField("rpm", parseNumInput(e.target.value, form.rpm))
                }
                className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-center text-sm font-extrabold text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => stepVal("rpm", form.rpm, 10, 1200, 1700, 0)}
                aria-label="Tambah RPM"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <input
              type="range"
              min={1200}
              max={1700}
              step={5}
              value={Math.min(1700, Math.max(1200, form.rpm))}
              onChange={(e) =>
                onChangeField("rpm", parseNumInput(e.target.value, form.rpm))
              }
              className="genset-slider w-full"
            />
          </div>

          {spec.hasBatteryVdc ? (
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <BatteryCharging className="h-3.5 w-3.5 text-slate-500" />
                  Battery Voltage (VDC)
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 tabular-nums ${BADGE_CLASSES[battBadge.tone]}`}
                >
                  {form.batteryVdc.toFixed(1)} V • {battBadge.label}
                </span>
              </div>
              <div className="mb-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    stepVal("batteryVdc", form.batteryVdc, -0.2, 18, 32, 1)
                  }
                  aria-label="Kurangi Battery VDC"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 active:scale-95"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={form.batteryVdc}
                  onChange={(e) =>
                    onChangeField(
                      "batteryVdc",
                      parseNumInput(e.target.value, form.batteryVdc)
                    )
                  }
                  className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-center text-sm font-extrabold text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    stepVal("batteryVdc", form.batteryVdc, 0.2, 18, 32, 1)
                  }
                  aria-label="Tambah Battery VDC"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="range"
                min={20}
                max={30}
                step={0.1}
                value={Math.min(30, Math.max(20, form.batteryVdc))}
                onChange={(e) =>
                  onChangeField(
                    "batteryVdc",
                    parseNumInput(e.target.value, form.batteryVdc)
                  )
                }
                className="genset-slider w-full"
              />
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <span className="font-bold">Cabang Manual (Genset 3):</span>{" "}
                Parameter <strong>Battery Voltage (VDC)</strong> tidak dicatat
                pada unit Manual Operation Nonstop sesuai flowchart operasional.
              </div>
            </div>
          )}

          {/* Hour Meter Odometer */}
          <div className="rounded-xl bg-slate-900 p-3.5 text-white">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-200">Hour Meter (Jam)</span>
              <span className="font-mono text-[11px] font-semibold text-amber-300 tabular-nums">
                Terakhir: {lastHm.toFixed(1)} Jam
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={form.hourMeter}
                onChange={(e) =>
                  onChangeField(
                    "hourMeter",
                    parseNumInput(e.target.value, form.hourMeter)
                  )
                }
                className="h-11 min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 font-mono text-lg font-black text-amber-400 tabular-nums focus:border-sky-400 focus:outline-none"
              />
              <span
                className={`rounded-lg px-2.5 py-2 font-mono text-xs font-bold tabular-nums ${
                  hmWarning
                    ? "bg-rose-500/20 text-rose-300"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                {hmDelta >= 0 ? `+${hmDelta}` : hmDelta} j
              </span>
            </div>
            {hmWarning && (
              <p className="mt-1.5 text-[11px] text-rose-300">
                Peringatan: Hour Meter mundur dari catatan terakhir (
                {lastHm.toFixed(1)} Jam). Sistem akan meminta konfirmasi sebelum
                menyimpan.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Validation Status & Action Bar */}
      <section
        className={`rounded-2xl border p-4 shadow-2xs sm:p-5 ${
          anomalies.length === 0
            ? "border-emerald-200 bg-emerald-50/70"
            : "border-rose-200 bg-rose-50/80"
        }`}
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3">
            {anomalies.length === 0 ? (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
                <AlertTriangle className="h-5 w-5" />
              </div>
            )}
            <div>
              <h3
                className={`text-sm font-extrabold ${
                  anomalies.length === 0 ? "text-emerald-950" : "text-rose-950"
                }`}
              >
                {anomalies.length === 0
                  ? "Semua Parameter dalam Batas Operasional Aman"
                  : `Terdeteksi ${anomalies.length} Temuan / Anomali Parameter`}
              </h3>
              {anomalies.length === 0 ? (
                <p className="mt-0.5 text-xs text-emerald-800">
                  Siap disimpan ke basis data monitoring, grafik multi-unit,
                  PM countdown, dan laporan bulanan.
                </p>
              ) : (
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {anomalies.map((item) => (
                    <li
                      key={item}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-bold text-rose-800 ring-1 ring-rose-200"
                    >
                      <AlertTriangle className="h-3 w-3 text-rose-600" />
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onResetForm}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Default
            </button>

            <button
              type="button"
              onClick={onCopyWa}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 active:scale-95"
            >
              {copiedWa ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedWa ? "Tersalin" : "Salin WA"}
            </button>

            <button
              type="button"
              onClick={onSaveRecord}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-5 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 active:scale-95"
            >
              <Save className="h-4 w-4" />
              Simpan Data Monitoring
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
