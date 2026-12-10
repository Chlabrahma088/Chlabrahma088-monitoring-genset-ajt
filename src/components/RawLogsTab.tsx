"use client";

import { ChangeEvent, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  Camera,
  CheckCircle2,
  Cloud,
  Download,
  Edit3,
  FileJson,
  FileSpreadsheet,
  Lock,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  DEFAULT_EQUIPMENT_CHECKS,
  EQUIPMENT_ITEMS,
  GENSET_UNITS,
  SHIFT_OPTIONS,
  calculateAmpAvg,
  calculateVoltAvg,
  createDefaultFormState,
  detectShiftFromTime,
  evaluateAnomalies,
  formatMonthLabel,
  getEffectiveKw,
  getLastHourMeter,
} from "@/lib/gensetSpecs";
import {
  EquipmentChecks,
  GensetId,
  GensetLogRecord,
  PlantSettings,
  PowerFactorType,
  ShiftName,
  UserRole,
} from "@/types/genset";

interface RawLogsTabProps {
  records: GensetLogRecord[];
  selectedMonth: string;
  availableMonths: string[];
  userRole: UserRole;
  settings: PlantSettings;
  onRequestSupervisor: () => void;
  onUpsertRecord: (record: GensetLogRecord) => void;
  onDeleteRecord: (id: string) => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onImportJson: (records: GensetLogRecord[]) => void;
  onOpenSheetsModal: () => void;
  onClearAll: () => void;
}

interface EditDraft {
  id: string;
  date: string;
  time: string;
  shift: ShiftName;
  unitId: GensetId;
  operator: string;
  voltR: number;
  voltS: number;
  voltT: number;
  voltN: number;
  ampR: number;
  ampS: number;
  ampT: number;
  ampN: number;
  kw: number;
  freq: number;
  pf: number;
  pfType: PowerFactorType;
  oilPressure: number;
  temp: number;
  rpm: number;
  batteryVdc: number;
  hourMeter: number;
  fuelLevelPct: number;
  fuelRefillLiters: number;
  downtimeMinutes: number;
  equipment: EquipmentChecks;
  notes: string;
  photoDataUrl: string | null;
  findingResolved: boolean;
  resolutionNote: string;
}

export function RawLogsTab({
  records,
  selectedMonth,
  availableMonths,
  userRole,
  settings,
  onRequestSupervisor,
  onUpsertRecord,
  onDeleteRecord,
  onExportExcel,
  onExportCsv,
  onImportJson,
  onOpenSheetsModal,
  onClearAll,
}: RawLogsTabProps) {
  const [search, setSearch] = useState("");
  const [unitFilter, setUnitFilter] = useState<"ALL" | GensetId>("ALL");
  const [periodFilter, setPeriodFilter] = useState<string>("ALL");
  const [modalDraft, setModalDraft] = useState<EditDraft | null>(null);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const isSupervisor = userRole === "supervisor";

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...records]
      .filter((r) => {
        if (unitFilter !== "ALL" && r.unitId !== unitFilter) return false;
        if (periodFilter === "SELECTED") {
          if (selectedMonth !== "ALL" && !r.date.startsWith(selectedMonth)) {
            return false;
          }
        } else if (periodFilter !== "ALL" && !r.date.startsWith(periodFilter)) {
          return false;
        }
        if (q) {
          const hay = [
            r.unitId,
            GENSET_UNITS[r.unitId].name,
            r.operator,
            r.shift,
            r.notes,
            r.date,
            r.anomalies.join(" "),
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
  }, [records, search, unitFilter, periodFilter, selectedMonth]);

  const openNewModal = () => {
    const base = createDefaultFormState("GS-1", records);
    setIsEditingExisting(false);
    setModalDraft({
      id: `log-${Date.now()}`,
      ...base,
      findingResolved: false,
      resolutionNote: "",
    });
  };

  const openEditModal = (r: GensetLogRecord) => {
    if (!isSupervisor) {
      onRequestSupervisor();
      return;
    }
    setIsEditingExisting(true);
    setModalDraft({
      id: r.id,
      date: r.date,
      time: r.time,
      shift: r.shift || detectShiftFromTime(r.time),
      unitId: r.unitId,
      operator: r.operator,
      voltR: r.voltR,
      voltS: r.voltS,
      voltT: r.voltT,
      voltN: r.voltN,
      ampR: r.ampR,
      ampS: r.ampS,
      ampT: r.ampT,
      ampN: r.ampN,
      kw: r.kw,
      freq: r.freq,
      pf: r.pf,
      pfType: r.pfType,
      oilPressure: r.oilPressure,
      temp: r.temp,
      rpm: r.rpm,
      batteryVdc: r.batteryVdc ?? 26.4,
      hourMeter: r.hourMeter,
      fuelLevelPct: r.fuelLevelPct ?? 75,
      fuelRefillLiters: r.fuelRefillLiters ?? 0,
      downtimeMinutes: r.downtimeMinutes ?? 0,
      equipment: { ...DEFAULT_EQUIPMENT_CHECKS, ...r.equipment },
      notes: r.notes,
      photoDataUrl: r.photoDataUrl ?? null,
      findingResolved: r.findingResolved,
      resolutionNote: r.resolutionNote ?? "",
    });
  };

  const handleSaveModal = () => {
    if (!modalDraft) return;
    const spec = GENSET_UNITS[modalDraft.unitId];
    const effectiveKw = getEffectiveKw(
      modalDraft.unitId,
      modalDraft.voltR,
      modalDraft.voltS,
      modalDraft.voltT,
      modalDraft.ampR,
      modalDraft.ampS,
      modalDraft.ampT,
      modalDraft.pf,
      modalDraft.kw
    );
    const batt = spec.hasBatteryVdc ? modalDraft.batteryVdc : null;
    const anomalies = evaluateAnomalies(
      {
        unitId: modalDraft.unitId,
        voltR: modalDraft.voltR,
        voltS: modalDraft.voltS,
        voltT: modalDraft.voltT,
        ampR: modalDraft.ampR,
        ampS: modalDraft.ampS,
        ampT: modalDraft.ampT,
        kw: effectiveKw,
        freq: modalDraft.freq,
        oilPressure: modalDraft.oilPressure,
        temp: modalDraft.temp,
        rpm: modalDraft.rpm,
        batteryVdc: batt,
        fuelLevelPct: modalDraft.fuelLevelPct,
        downtimeMinutes: modalDraft.downtimeMinutes,
        equipment: modalDraft.equipment,
      },
      settings.thresholds[modalDraft.unitId]
    );

    onUpsertRecord({
      id: modalDraft.id,
      date: modalDraft.date,
      time: modalDraft.time,
      shift: modalDraft.shift,
      unitId: modalDraft.unitId,
      mode: spec.mode,
      operator: modalDraft.operator.trim(),
      voltR: modalDraft.voltR,
      voltS: modalDraft.voltS,
      voltT: modalDraft.voltT,
      voltN: modalDraft.voltN,
      ampR: modalDraft.ampR,
      ampS: modalDraft.ampS,
      ampT: modalDraft.ampT,
      ampN: modalDraft.ampN,
      kw: effectiveKw,
      freq: modalDraft.freq,
      pf: modalDraft.pf,
      pfType: modalDraft.pfType,
      oilPressure: modalDraft.oilPressure,
      temp: modalDraft.temp,
      rpm: modalDraft.rpm,
      batteryVdc: batt,
      hourMeter: modalDraft.hourMeter,
      fuelLevelPct: modalDraft.fuelLevelPct,
      fuelRefillLiters: modalDraft.fuelRefillLiters,
      downtimeMinutes: modalDraft.downtimeMinutes,
      equipment: modalDraft.equipment,
      notes: modalDraft.notes.trim(),
      photoDataUrl: modalDraft.photoDataUrl,
      anomalies,
      findingResolved: modalDraft.findingResolved,
      resolutionNote: modalDraft.resolutionNote.trim() || undefined,
    });
    setModalDraft(null);
  };

  const handleBackupJson = () => {
    const blob = new Blob([JSON.stringify(records, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `genset_logs_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleJsonUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (Array.isArray(parsed)) {
        onImportJson(parsed as GensetLogRecord[]);
      }
    } finally {
      e.target.value = "";
    }
  };

  const draftEffectiveKw = modalDraft
    ? getEffectiveKw(
        modalDraft.unitId,
        modalDraft.voltR,
        modalDraft.voltS,
        modalDraft.voltT,
        modalDraft.ampR,
        modalDraft.ampS,
        modalDraft.ampT,
        modalDraft.pf,
        modalDraft.kw
      )
    : 0;

  return (
    <div className="space-y-4">
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json"
        onChange={handleJsonUpload}
        className="hidden"
      />

      {/* Toolbar */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari operator, shift, unit, catatan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-300 bg-slate-50 pr-3 pl-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={unitFilter}
              onChange={(e) =>
                setUnitFilter(e.target.value as "ALL" | GensetId)
              }
              className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800 focus:border-sky-500 focus:outline-none"
            >
              <option value="ALL">Semua Unit</option>
              <option value="GS-1">Genset 1</option>
              <option value="GS-2">Genset 2</option>
              <option value="GS-3">Genset 3</option>
            </select>

            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800 focus:border-sky-500 focus:outline-none"
            >
              <option value="ALL">Semua Bulan</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-bold text-white shadow-2xs hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Record
            </button>
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={handleBackupJson}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <FileJson className="h-3.5 w-3.5" />
              Backup
            </button>
            <button
              type="button"
              onClick={() =>
                isSupervisor
                  ? jsonInputRef.current?.click()
                  : onRequestSupervisor()
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Impor JSON
            </button>
            <button
              type="button"
              onClick={onOpenSheetsModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-2.5 text-xs font-bold text-sky-800 hover:bg-sky-100"
            >
              <Cloud className="h-3.5 w-3.5" />
              Sheets
            </button>
            <button
              type="button"
              onClick={() =>
                isSupervisor ? setConfirmClearOpen(true) : onRequestSupervisor()
              }
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              {isSupervisor ? (
                <Trash2 className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              Kosongkan
            </button>
          </div>
        </div>
      </section>

      {/* Records Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs">
          <span className="font-bold text-slate-700">
            Menampilkan {filteredRecords.length} dari {records.length} log
            monitoring
          </span>
          <span className="text-[11px] text-slate-500">
            {isSupervisor
              ? "Mode Supervisor: Edit & hapus aktif"
              : "Mode Operator: Edit/hapus terkunci untuk Supervisor"}
          </span>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Belum ada record monitoring yang cocok dengan filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1160px] border-collapse text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                  <th className="px-3 py-2.5">Tanggal / Shift</th>
                  <th className="px-3 py-2.5">Unit</th>
                  <th className="px-3 py-2.5">Operator</th>
                  <th className="px-3 py-2.5">Volt R/S/T/N</th>
                  <th className="px-3 py-2.5">Amp R/S/T/N</th>
                  <th className="px-3 py-2.5 text-right">kW</th>
                  <th className="px-3 py-2.5">Hz / PF</th>
                  <th className="px-3 py-2.5 text-right">Oil / Temp</th>
                  <th className="px-3 py-2.5">RPM / Batt</th>
                  <th className="px-3 py-2.5 text-right">HM</th>
                  <th className="px-3 py-2.5 text-right">BBM / Refill</th>
                  <th className="px-3 py-2.5">Equipment</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((r) => {
                  const eqOk = EQUIPMENT_ITEMS.filter(
                    (i) => r.equipment[i.key]
                  ).length;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] font-semibold text-slate-800">
                        {r.date} {r.time}
                        <div className="font-sans text-[10px] font-normal text-slate-400">
                          {r.shift}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span className="font-extrabold text-slate-900">
                          {r.unitId}
                        </span>{" "}
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            r.mode === "AUTO"
                              ? "bg-sky-50 text-sky-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {r.mode}
                        </span>
                      </td>
                      <td className="max-w-[120px] truncate px-3 py-2.5 text-slate-700">
                        {r.operator || "-"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-slate-600">
                        {r.voltR}/{r.voltS}/{r.voltT}/{r.voltN}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-slate-600">
                        {r.ampR}/{r.ampS}/{r.ampT}/{r.ampN}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-extrabold text-slate-900">
                        {r.kw.toFixed(1)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-slate-700">
                        {r.freq.toFixed(2)} / {r.pf.toFixed(2)} {r.pfType}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[11px] text-slate-700">
                        {r.oilPressure} / {r.temp.toFixed(1)}°C
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-slate-700">
                        {r.rpm} /{" "}
                        {r.batteryVdc !== null
                          ? `${r.batteryVdc.toFixed(1)}V`
                          : "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                        {r.hourMeter.toFixed(1)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[11px] text-slate-700">
                        {r.fuelLevelPct ?? 75}%
                        {(r.fuelRefillLiters ?? 0) > 0 && (
                          <span className="ml-1 font-bold text-emerald-700">
                            +{r.fuelRefillLiters}L
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <div className="inline-flex items-center gap-1">
                          {r.anomalies.length === 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              {eqOk}/6
                            </span>
                          ) : (
                            <span
                              title={r.anomalies.join(", ")}
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                r.findingResolved
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-rose-100 text-rose-800"
                              }`}
                            >
                              <AlertTriangle className="h-3 w-3" />
                              {r.anomalies.length}
                            </span>
                          )}
                          {r.photoDataUrl && (
                            <Camera className="h-3.5 w-3.5 text-sky-600" />
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(r)}
                            aria-label="Edit record"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-sky-50 hover:text-sky-700"
                          >
                            {isSupervisor ? (
                              <Edit3 className="h-3.5 w-3.5" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              isSupervisor
                                ? onDeleteRecord(r.id)
                                : onRequestSupervisor()
                            }
                            aria-label="Hapus record"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Confirm Clear All Modal */}
      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setConfirmClearOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-extrabold text-slate-900">
              Kosongkan Seluruh Data Log?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Semua {records.length} record monitoring akan dihapus. Disarankan
              melakukan <strong>Backup JSON</strong> atau{" "}
              <strong>Export Excel</strong> terlebih dahulu.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClearOpen(false);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Ya, Kosongkan Semua
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Record Modal */}
      {modalDraft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setModalDraft(null)}
        >
          <div
            className="my-8 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {isEditingExisting
                    ? "Edit Record Monitoring Genset"
                    : "Tambah Record Monitoring Baru"}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Aturan Auto vs Manual & perhitungan 3-phase otomatis diterapkan
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalDraft(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1 text-xs">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Unit
                  </label>
                  <select
                    value={modalDraft.unitId}
                    onChange={(e) => {
                      const nextUnit = e.target.value as GensetId;
                      setModalDraft({
                        ...modalDraft,
                        unitId: nextUnit,
                        hourMeter: isEditingExisting
                          ? modalDraft.hourMeter
                          : Number(
                              (getLastHourMeter(nextUnit, records) + 1).toFixed(
                                1
                              )
                            ),
                      });
                    }}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 font-bold"
                  >
                    <option value="GS-1">Genset 1 (AUTO)</option>
                    <option value="GS-2">Genset 2 (AUTO)</option>
                    <option value="GS-3">Genset 3 (MANUAL)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={modalDraft.date}
                    onChange={(e) =>
                      setModalDraft({ ...modalDraft, date: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Jam
                  </label>
                  <input
                    type="time"
                    value={modalDraft.time}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        time: e.target.value,
                        shift: detectShiftFromTime(e.target.value),
                      })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Shift
                  </label>
                  <select
                    value={modalDraft.shift}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        shift: e.target.value as ShiftName,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2"
                  >
                    {SHIFT_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Operator
                  </label>
                  <input
                    type="text"
                    value={modalDraft.operator}
                    onChange={(e) =>
                      setModalDraft({ ...modalDraft, operator: e.target.value })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    ["voltR", "Volt R-S"],
                    ["voltS", "Volt S-T"],
                    ["voltT", "Volt T-R"],
                    ["voltN", "Volt R-N"],
                    ["ampR", "Amp R"],
                    ["ampS", "Amp S"],
                    ["ampT", "Amp T"],
                    ["ampN", "Amp N"],
                  ] as const
                ).map(([k, lbl]) => (
                  <div key={k}>
                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                      {lbl}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={modalDraft[k]}
                      onChange={(e) =>
                        setModalDraft({
                          ...modalDraft,
                          [k]: Number(e.target.value) || 0,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-slate-300 px-2 text-center font-bold tabular-nums"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 flex items-center gap-1 font-bold text-slate-700">
                    Beban kW
                    {GENSET_UNITS[modalDraft.unitId].kwMode === "formula" && (
                      <Calculator className="h-3 w-3 text-amber-600" />
                    )}
                  </label>
                  {GENSET_UNITS[modalDraft.unitId].kwMode === "formula" ? (
                    <div className="flex h-9 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 font-mono font-black text-amber-900">
                      {draftEffectiveKw.toFixed(1)} kW
                    </div>
                  ) : (
                    <input
                      type="number"
                      step="0.1"
                      value={modalDraft.kw}
                      onChange={(e) =>
                        setModalDraft({
                          ...modalDraft,
                          kw: Number(e.target.value) || 0,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-slate-300 px-2 font-bold tabular-nums"
                    />
                  )}
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Freq (Hz)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={modalDraft.freq}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        freq: Number(e.target.value) || 50,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2 font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Power Factor
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      step="0.01"
                      min="0.5"
                      max="1"
                      value={modalDraft.pf}
                      onChange={(e) =>
                        setModalDraft({
                          ...modalDraft,
                          pf: Number(e.target.value) || 0.85,
                        })
                      }
                      className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 px-2 font-bold tabular-nums"
                    />
                    <select
                      value={modalDraft.pfType}
                      onChange={(e) =>
                        setModalDraft({
                          ...modalDraft,
                          pfType: e.target.value as PowerFactorType,
                        })
                      }
                      className="h-9 rounded-lg border border-slate-300 px-1.5 font-bold"
                    >
                      <option value="Lg">Lg</option>
                      <option value="Ld">Ld</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Hour Meter
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={modalDraft.hourMeter}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        hourMeter: Number(e.target.value) || 0,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2 font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Oil (kPa)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={modalDraft.oilPressure}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        oilPressure: Number(e.target.value) || 0,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2 font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Temp (°C)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={modalDraft.temp}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        temp: Number(e.target.value) || 0,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2 font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    RPM
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={modalDraft.rpm}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        rpm: Number(e.target.value) || 1500,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2 font-bold tabular-nums"
                  />
                </div>

                {GENSET_UNITS[modalDraft.unitId].hasBatteryVdc ? (
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">
                      Batt (VDC)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={modalDraft.batteryVdc}
                      onChange={(e) =>
                        setModalDraft({
                          ...modalDraft,
                          batteryVdc: Number(e.target.value) || 26.4,
                        })
                      }
                      className="h-9 w-full rounded-lg border border-slate-300 px-2 font-bold tabular-nums"
                    />
                  </div>
                ) : (
                  <div className="flex items-end">
                    <div className="flex h-9 w-full items-center justify-center rounded-lg bg-amber-50 px-2 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                      Tanpa Batt VDC (Manual)
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    BBM (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={modalDraft.fuelLevelPct}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        fuelLevelPct: Number(e.target.value) || 0,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2 font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Refill (L)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={modalDraft.fuelRefillLiters}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        fuelRefillLiters: Number(e.target.value) || 0,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2 font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Downtime (Mnt)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={modalDraft.downtimeMinutes}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        downtimeMinutes: Number(e.target.value) || 0,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2 font-bold tabular-nums"
                  />
                </div>
              </div>

              {GENSET_UNITS[modalDraft.unitId].kwMode === "formula" && (
                <div className="rounded-lg bg-amber-50 px-3 py-2 font-mono text-[11px] text-amber-900 ring-1 ring-amber-200">
                  Auto 3-Phase: (√3 ×{" "}
                  {calculateVoltAvg(
                    modalDraft.voltR,
                    modalDraft.voltS,
                    modalDraft.voltT
                  )}
                  V ×{" "}
                  {calculateAmpAvg(
                    modalDraft.ampR,
                    modalDraft.ampS,
                    modalDraft.ampT
                  )}
                  A × {modalDraft.pf}) / 1000 = {draftEffectiveKw.toFixed(1)} kW
                </div>
              )}

              <div>
                <label className="mb-1.5 block font-bold text-slate-700">
                  Status 6 Pengecekan Equipment
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {EQUIPMENT_ITEMS.map((item) => {
                    const ok = modalDraft.equipment[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setModalDraft({
                            ...modalDraft,
                            equipment: {
                              ...modalDraft.equipment,
                              [item.key]: !ok,
                            },
                          })
                        }
                        className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-[11px] font-bold ${
                          ok
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-rose-300 bg-rose-50 text-rose-800"
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <span>{ok ? "OK" : "TEMUAN"}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Catatan Lapangan
                  </label>
                  <textarea
                    rows={2}
                    value={modalDraft.notes}
                    onChange={(e) =>
                      setModalDraft({ ...modalDraft, notes: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 p-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Catatan Tindak Lanjut (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={modalDraft.resolutionNote}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        resolutionNote: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 p-2"
                  />
                </div>
              </div>

              {isSupervisor && (
                <label className="inline-flex cursor-pointer items-center gap-2 font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={modalDraft.findingResolved}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        findingResolved: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Temuan Sudah Selesai (Resolved)
                </label>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModalDraft(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveModal}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                {isEditingExisting ? "Simpan Perubahan" : "Simpan Record Baru"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
