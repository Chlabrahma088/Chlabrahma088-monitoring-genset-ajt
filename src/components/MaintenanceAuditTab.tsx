"use client";

import { useMemo, useState } from "react";
import {
  Check,
  ClipboardList,
  Download,
  History,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { GENSET_UNITS } from "@/lib/gensetSpecs";
import {
  AuditActionType,
  AuditLogEntry,
  BadgeTone,
  GensetId,
  PmServiceRecord,
  PmServiceTier,
  PmStatus,
  UserRole,
} from "@/types/genset";

const SPARE_PART_OPTIONS = [
  "Oli Engine 15W-40",
  "Filter Oli",
  "Filter Solar (Fuel)",
  "Filter Udara",
  "Water Separator",
  "Coolant Radiator",
  "Vanbelt Alternator/Fan",
  "Air Aki / Battery",
];

const PM_TIERS: PmServiceTier[] = ["PM 250", "PM 500", "PM 1000", "Corrective"];

const BADGE_CLASSES: Record<BadgeTone, string> = {
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  sky: "bg-sky-50 text-sky-700 ring-sky-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  rose: "bg-rose-50 text-rose-700 ring-rose-200",
};

const ACTION_LABELS: Record<
  AuditActionType,
  { label: string; tone: string }
> = {
  LOGIN_SUPERVISOR: {
    label: "Login Spv",
    tone: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  LOGOUT_SUPERVISOR: {
    label: "Logout Spv",
    tone: "bg-slate-100 text-slate-700 ring-slate-200",
  },
  CHANGE_PIN: {
    label: "Ubah PIN",
    tone: "bg-amber-100 text-amber-900 ring-amber-300",
  },
  CREATE_LOG: {
    label: "Input Log",
    tone: "bg-sky-50 text-sky-700 ring-sky-200",
  },
  UPDATE_LOG: {
    label: "Edit Log",
    tone: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  },
  DELETE_LOG: {
    label: "Hapus Log",
    tone: "bg-rose-50 text-rose-700 ring-rose-200",
  },
  RESOLVE_FINDING: {
    label: "Close Temuan",
    tone: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  REOPEN_FINDING: {
    label: "Reopen Temuan",
    tone: "bg-amber-50 text-amber-700 ring-amber-200",
  },
  CLEAR_LOGS: {
    label: "Kosongkan Log",
    tone: "bg-rose-100 text-rose-800 ring-rose-300",
  },
  RESET_LOGS: {
    label: "Reset Data",
    tone: "bg-rose-50 text-rose-700 ring-rose-200",
  },
  RECORD_PM: {
    label: "Catat PM",
    tone: "bg-teal-50 text-teal-800 ring-teal-200",
  },
  DELETE_PM: {
    label: "Hapus PM",
    tone: "bg-rose-50 text-rose-700 ring-rose-200",
  },
  UPDATE_SETTINGS: {
    label: "Ubah Setting",
    tone: "bg-purple-50 text-purple-800 ring-purple-200",
  },
};

function formatAuditTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

interface MaintenanceAuditTabProps {
  pmList: PmStatus[];
  pmRecords: PmServiceRecord[];
  auditLogs: AuditLogEntry[];
  userRole: UserRole;
  preselectedPmUnit: GensetId | null;
  onClearPreselectedPmUnit: () => void;
  onRequestSupervisor: () => void;
  onCreatePmRecord: (draft: {
    date: string;
    unitId: GensetId;
    pmTier: PmServiceTier;
    hourMeter: number;
    technician: string;
    vendorOrTeam: string;
    partsReplaced: string[];
    oilLiters: number;
    notes: string;
  }) => Promise<boolean>;
  onDeletePmRecord: (id: string) => void;
  onRefreshAudit: () => void;
}

export function MaintenanceAuditTab({
  pmList,
  pmRecords,
  auditLogs,
  userRole,
  preselectedPmUnit,
  onClearPreselectedPmUnit,
  onRequestSupervisor,
  onCreatePmRecord,
  onDeletePmRecord,
  onRefreshAudit,
}: MaintenanceAuditTabProps) {
  const [subTab, setSubTab] = useState<"pm" | "audit">("pm");
  const [unitFilter, setUnitFilter] = useState<"ALL" | GensetId>("ALL");
  const [auditSearch, setAuditSearch] = useState("");
  const [auditRoleFilter, setAuditRoleFilter] = useState<
    "ALL" | "supervisor" | "operator"
  >("ALL");

  const [pmModalOpen, setPmModalOpen] = useState(false);
  const [savingPm, setSavingPm] = useState(false);
  const [pmUnit, setPmUnit] = useState<GensetId>("GS-1");
  const [pmDate, setPmDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [pmTier, setPmTier] = useState<PmServiceTier>("PM 250");
  const [pmHm, setPmHm] = useState<number>(1420.5);
  const [pmTech, setPmTech] = useState("");
  const [pmVendor, setPmVendor] = useState("Tim Mekanik PT Adaro Jasa Tirta");
  const [pmOilLiters, setPmOilLiters] = useState<number>(42);
  const [pmParts, setPmParts] = useState<string[]>([
    "Oli Engine 15W-40",
    "Filter Oli",
    "Filter Solar (Fuel)",
  ]);
  const [pmNotes, setPmNotes] = useState("");

  const isSupervisor = userRole === "supervisor";

  const openPmModalForUnit = (uid: GensetId) => {
    if (!isSupervisor) {
      onRequestSupervisor();
      return;
    }
    const pmInfo = pmList.find((p) => p.unitId === uid);
    setPmUnit(uid);
    setPmDate(new Date().toISOString().slice(0, 10));
    setPmTier(pmInfo?.nextPmTier ?? "PM 250");
    setPmHm(pmInfo?.currentHm ?? GENSET_UNITS[uid].defaultHm);
    setPmVendor(
      uid === "GS-3"
        ? "Vendor Diamond Hire"
        : "Tim Mekanik PT Adaro Jasa Tirta"
    );
    setPmOilLiters(uid === "GS-3" ? 48 : 42);
    setPmParts(["Oli Engine 15W-40", "Filter Oli", "Filter Solar (Fuel)"]);
    setPmNotes("");
    setPmModalOpen(true);
  };

  // Triggered when user clicks "Catat PM Selesai" from Tab 1
  if (preselectedPmUnit) {
    const target = preselectedPmUnit;
    onClearPreselectedPmUnit();
    setTimeout(() => openPmModalForUnit(target), 0);
  }

  const filteredPm = useMemo(
    () =>
      pmRecords.filter((r) =>
        unitFilter === "ALL" ? true : r.unitId === unitFilter
      ),
    [pmRecords, unitFilter]
  );

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (auditRoleFilter !== "ALL" && entry.role !== auditRoleFilter) {
        return false;
      }
      if (q) {
        const hay = `${entry.actor} ${entry.action} ${entry.summary} ${entry.unitId ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditLogs, auditRoleFilter, auditSearch]);

  const togglePart = (part: string) => {
    setPmParts((prev) =>
      prev.includes(part) ? prev.filter((p) => p !== part) : [...prev, part]
    );
  };

  const handleSubmitPm = async () => {
    setSavingPm(true);
    const ok = await onCreatePmRecord({
      date: pmDate,
      unitId: pmUnit,
      pmTier,
      hourMeter: pmHm,
      technician: pmTech.trim() || "Tim Mekanik",
      vendorOrTeam: pmVendor.trim(),
      partsReplaced: pmParts,
      oilLiters: pmOilLiters,
      notes: pmNotes.trim(),
    });
    setSavingPm(false);
    if (ok) setPmModalOpen(false);
  };

  const handleExportPmCsv = () => {
    const header = [
      "Tanggal",
      "Unit",
      "Tier",
      "HM_Servis",
      "Mekanik",
      "Tim_Vendor",
      "Oli_Liter",
      "Sparepart_Diganti",
      "Dicatat_Oleh",
      "Catatan",
    ].join(",");
    const esc = (v: string | number) =>
      `"${String(v).replace(/"/g, '""')}"`;
    const rows = pmRecords.map((r) =>
      [
        r.date,
        r.unitId,
        r.pmTier,
        r.hourMeter,
        r.technician,
        r.vendorOrTeam,
        r.oilLiters,
        r.partsReplaced.join("; "),
        r.loggedBy,
        r.notes,
      ]
        .map(esc)
        .join(",")
    );
    const blob = new Blob([[header, ...rows].join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `riwayat_pm_genset_ajt_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="inline-flex gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setSubTab("pm")}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === "pm"
                ? "bg-slate-900 text-white shadow-2xs"
                : "text-slate-600 hover:bg-white"
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            Logbook Service & Sparepart ({pmRecords.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("audit")}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              subTab === "audit"
                ? "bg-slate-900 text-white shadow-2xs"
                : "text-slate-600 hover:bg-white"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Audit Trail Keamanan ({auditLogs.length})
          </button>
        </div>

        {subTab === "pm" ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPmCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV PM
            </button>
            <button
              type="button"
              onClick={() => openPmModalForUnit("GS-1")}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white shadow-2xs hover:bg-slate-800"
            >
              {isSupervisor ? (
                <Plus className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              Catat Service PM
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onRefreshAudit}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Muat Ulang Audit
          </button>
        )}
      </section>

      {/* SUB-TAB 1: PM SERVICE & SPAREPART LOGBOOK */}
      {subTab === "pm" && (
        <div className="space-y-5">
          {/* 3 PM Readiness Cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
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
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: u.accentHex }}
                        />
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {u.name} ({u.kva} kVA)
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-500">{u.owner}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 tabular-nums ${BADGE_CLASSES[pm.tone]}`}
                    >
                      {pm.hoursRemaining <= 0
                        ? `Overdue ${Math.abs(pm.hoursRemaining)} j`
                        : `Sisa ${pm.hoursRemaining} Jam`}
                    </span>
                  </div>

                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${pm.progressPct}%` }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                    <span>
                      Last PM: <strong>{pm.lastServiceHm} j</strong>
                    </span>
                    <span>
                      Target {pm.nextPmTier}:{" "}
                      <strong>{pm.nextServiceHm} j</strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openPmModalForUnit(pm.unitId)}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-800 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
                  >
                    {isSupervisor ? (
                      <Wrench className="h-3.5 w-3.5" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    Catat Service {pm.nextPmTier} ({u.shortName})
                  </button>
                </div>
              );
            })}
          </div>

          {/* PM History Table */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-sky-600" />
                <h3 className="text-xs font-extrabold text-slate-900 sm:text-sm">
                  Riwayat Preventive Maintenance & Penggantian Sparepart
                </h3>
              </div>
              <div className="flex gap-1">
                {(["ALL", "GS-1", "GS-2", "GS-3"] as const).map((uid) => (
                  <button
                    key={uid}
                    type="button"
                    onClick={() => setUnitFilter(uid)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      unitFilter === uid
                        ? "bg-slate-900 text-white"
                        : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {uid === "ALL" ? "Semua" : uid}
                  </button>
                ))}
              </div>
            </div>

            {filteredPm.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada riwayat service PM untuk unit ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                      <th className="px-4 py-2.5">Tanggal</th>
                      <th className="px-4 py-2.5">Unit & Tier</th>
                      <th className="px-4 py-2.5 text-right">HM Servis</th>
                      <th className="px-4 py-2.5">Mekanik / Vendor</th>
                      <th className="px-4 py-2.5">Sparepart & Oli Diganti</th>
                      <th className="px-4 py-2.5">Dicatat Oleh</th>
                      <th className="px-4 py-2.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPm.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-bold text-slate-800">
                          {r.date}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="font-extrabold text-slate-900">
                            {GENSET_UNITS[r.unitId].name}
                          </div>
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              r.pmTier === "Corrective"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-sky-50 text-sky-700"
                            }`}
                          >
                            {r.pmTier}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-extrabold text-slate-900 tabular-nums">
                          {r.hourMeter.toFixed(1)} Jam
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-800">
                            {r.technician}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {r.vendorOrTeam}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {r.partsReplaced.map((p) => (
                              <span
                                key={p}
                                className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200"
                              >
                                {p}
                              </span>
                            ))}
                            {r.oilLiters > 0 && (
                              <span className="rounded-md bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                                {r.oilLiters} L Oli
                              </span>
                            )}
                          </div>
                          {r.notes && (
                            <p className="mt-1 text-[11px] text-slate-600">
                              {r.notes}
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold text-slate-600">
                          {r.loggedBy}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              isSupervisor
                                ? onDeletePmRecord(r.id)
                                : onRequestSupervisor()
                            }
                            aria-label="Hapus catatan PM"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                          >
                            {isSupervisor ? (
                              <Trash2 className="h-3.5 w-3.5" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUB-TAB 2: AUDIT TRAIL KEAMANAN */}
      {subTab === "audit" && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 p-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Audit Trail Aktivitas & Keamanan Server
                </h3>
                <p className="text-[11px] text-slate-500">
                  Mencatat otomatis setiap login Supervisor, input/edit/hapus
                  log, penutupan temuan, servis PM, dan perubahan pengaturan.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari aktor, aksi, unit..."
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  className="h-8 w-44 rounded-lg border border-slate-300 bg-white pr-2.5 pl-8 text-xs focus:border-sky-500 focus:outline-none"
                />
              </div>
              <select
                value={auditRoleFilter}
                onChange={(e) =>
                  setAuditRoleFilter(
                    e.target.value as "ALL" | "supervisor" | "operator"
                  )
                }
                className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-700"
              >
                <option value="ALL">Semua Role</option>
                <option value="supervisor">Supervisor</option>
                <option value="operator">Operator</option>
              </select>
            </div>
          </div>

          {filteredAudit.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada aktivitas audit yang cocok dengan filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                    <th className="px-4 py-2.5">Waktu (WITA)</th>
                    <th className="px-4 py-2.5">Aktor & Role</th>
                    <th className="px-4 py-2.5">Aksi</th>
                    <th className="px-4 py-2.5">Unit</th>
                    <th className="px-4 py-2.5">Keterangan Aktivitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAudit.map((entry) => {
                    const meta = ACTION_LABELS[entry.action] ?? {
                      label: entry.action,
                      tone: "bg-slate-100 text-slate-700 ring-slate-200",
                    };
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-slate-600">
                          {formatAuditTime(entry.timestamp)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <span className="font-bold text-slate-900">
                            {entry.actor}
                          </span>{" "}
                          <span
                            className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              entry.role === "supervisor"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {entry.role}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ring-1 ${meta.tone}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] font-bold text-slate-700">
                          {entry.unitId ?? "—"}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          {entry.summary}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* MODAL CATAT SERVICE PM BARU */}
      {pmModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setPmModalOpen(false)}
        >
          <div
            className="my-8 w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Catat Service Preventive Maintenance (PM)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Untuk PM 250/500/1000, target servis berikutnya otomatis
                  diperbarui dari HM servis ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPmModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Unit Genset
                  </label>
                  <select
                    value={pmUnit}
                    onChange={(e) => {
                      const uid = e.target.value as GensetId;
                      setPmUnit(uid);
                      const info = pmList.find((p) => p.unitId === uid);
                      if (info) setPmHm(info.currentHm);
                      setPmVendor(
                        uid === "GS-3"
                          ? "Vendor Diamond Hire"
                          : "Tim Mekanik PT Adaro Jasa Tirta"
                      );
                    }}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 font-bold"
                  >
                    <option value="GS-1">Genset 1 (500 kVA)</option>
                    <option value="GS-2">Genset 2 (500 kVA)</option>
                    <option value="GS-3">Genset 3 (550 kVA)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Jenis Service
                  </label>
                  <select
                    value={pmTier}
                    onChange={(e) => setPmTier(e.target.value as PmServiceTier)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 font-bold"
                  >
                    {PM_TIERS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Tanggal Servis
                  </label>
                  <input
                    type="date"
                    value={pmDate}
                    onChange={(e) => setPmDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    HM Saat Servis
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={pmHm}
                    onChange={(e) => setPmHm(Number(e.target.value) || 0)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2 font-mono font-extrabold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Nama Mekanik
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Dedi Kurniawan"
                    value={pmTech}
                    onChange={(e) => setPmTech(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Tim / Vendor Pelaksana
                  </label>
                  <input
                    type="text"
                    value={pmVendor}
                    onChange={(e) => setPmVendor(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Oli Diganti (Liter)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pmOilLiters}
                    onChange={(e) =>
                      setPmOilLiters(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 px-2.5 font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-bold text-slate-700">
                  Checklist Sparepart / Pekerjaan Diganti
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SPARE_PART_OPTIONS.map((part) => {
                    const selected = pmParts.includes(part);
                    return (
                      <button
                        key={part}
                        type="button"
                        onClick={() => togglePart(part)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ring-1 transition ${
                          selected
                            ? "bg-emerald-600 text-white ring-emerald-600"
                            : "bg-slate-50 text-slate-700 ring-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                        {part}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Catatan Pekerjaan / Rekomendasi Mekanik
                </label>
                <textarea
                  rows={2}
                  placeholder="Contoh: Ganti oli & filter selesai, hasil uji beban 30 menit normal..."
                  value={pmNotes}
                  onChange={(e) => setPmNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-2.5"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setPmModalOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingPm}
                onClick={handleSubmitPm}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {savingPm ? "Menyimpan..." : "Simpan Riwayat PM"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
