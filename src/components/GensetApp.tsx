"use client";

import Image from "next/image";
import {
  ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Activity,
  BarChart3,
  Check,
  Cloud,
  Copy,
  Database,
  FileSpreadsheet,
  FileText,
  KeyRound,
  MoreVertical,
  RotateCcw,
  Settings,
  ShieldCheck,
  Upload,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { AnalyticsDashboardTab } from "@/components/AnalyticsDashboardTab";
import { GoogleSheetsModal } from "@/components/GoogleSheetsModal";
import { MaintenanceAuditTab } from "@/components/MaintenanceAuditTab";
import { MonthlyReportTab } from "@/components/MonthlyReportTab";
import { RawLogsTab } from "@/components/RawLogsTab";
import {
  PlantSettingsModal,
  RoleLoginModal,
} from "@/components/SupervisorModals";
import { TelemetryInputTab } from "@/components/TelemetryInputTab";
import { DEFAULT_GENSET_LOGS, IS_STARTER_DATASET } from "@/data/starterLogs";
import {
  DEFAULT_EQUIPMENT_CHECKS,
  DEFAULT_PLANT_SETTINGS,
  GENSET_UNITS,
  calculateLoadPct,
  computeMonthlyAnalytics,
  createDefaultFormState,
  detectShiftFromTime,
  evaluateAnomalies,
  formatMonthLabel,
  getAvailableMonths,
  getEffectiveKw,
  getLastHourMeter,
  isCriticalAnomaly,
} from "@/lib/gensetSpecs";
import { pushLogsToAppsScript } from "@/lib/googleSheetsSync";
import {
  exportLogsToExcel,
  formatWhatsAppMonthlyReport,
  formatWhatsAppShiftReport,
  parseSpreadsheetBuffer,
  recordsToCsv,
} from "@/lib/spreadsheet";
import {
  AuditLogEntry,
  EquipmentCheckKey,
  GensetFormState,
  GensetId,
  GensetLogRecord,
  PlantSettings,
  PmServiceRecord,
  PmServiceTier,
  UserRole,
} from "@/types/genset";

const STORAGE_KEY_LOGS = "genset_ajt_logs_v2";
const STORAGE_KEY_SETTINGS = "genset_ajt_settings_v1";
const STORAGE_KEY_SHEETS_URL = "genset_ajt_sheets_script_url_v1";
const STORAGE_KEY_SHEET_LINK = "genset_ajt_sheets_doc_url_v1";

type ActiveTab = "input" | "dashboard" | "maintenance" | "report" | "logs";

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

export function GensetApp() {
  const [records, setRecords] = useState<GensetLogRecord[]>(DEFAULT_GENSET_LOGS);
  const [pmRecords, setPmRecords] = useState<PmServiceRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [settings, setSettings] = useState<PlantSettings>(DEFAULT_PLANT_SETTINGS);
  const [userRole, setUserRole] = useState<UserRole>("operator");
  const [supervisorName, setSupervisorName] = useState<string>("");
  const [supabaseEnabled, setSupabaseEnabled] = useState(false);
  const [dataSource, setDataSource] = useState<
    "starter" | "local" | "server" | "supabase"
  >("starter");
  const [activeTab, setActiveTab] = useState<ActiveTab>("input");
  const [selectedMonth, setSelectedMonth] = useState<string>("2026-12");
  const [selectedUnit, setSelectedUnit] = useState<"ALL" | GensetId>("ALL");
  const [preselectedPmUnit, setPreselectedPmUnit] = useState<GensetId | null>(
    null
  );

  const [form, setForm] = useState<GensetFormState>(() =>
    createDefaultFormState("GS-1", DEFAULT_GENSET_LOGS, "2026-12-10", "14:00")
  );
  const [simulating, setSimulating] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [copiedWa, setCopiedWa] = useState(false);
  const [copiedMonthlyWa, setCopiedMonthlyWa] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [sheetsModalOpen, setSheetsModalOpen] = useState(false);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [hmConfirmOpen, setHmConfirmOpen] = useState(false);
  const [sheetsScriptUrl, setSheetsScriptUrl] = useState("");
  const [sheetsDocUrl, setSheetsDocUrl] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3600);
  }, []);

  const refreshAuditLogs = useCallback(() => {
    fetch("/api/audit")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.entries)) {
          setAuditLogs(data.entries);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const now = new Date();
    const todayDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const currentMonth = todayDate.slice(0, 7);

    queueMicrotask(() => {
      setSelectedMonth(currentMonth);
      setForm((prev) => ({
        ...prev,
        date: todayDate,
        time: currentTime,
        shift: detectShiftFromTime(currentTime),
      }));
    });

    try {
      const savedScript = localStorage.getItem(STORAGE_KEY_SHEETS_URL);
      const savedDoc = localStorage.getItem(STORAGE_KEY_SHEET_LINK);
      if (savedScript) queueMicrotask(() => setSheetsScriptUrl(savedScript));
      if (savedDoc) queueMicrotask(() => setSheetsDocUrl(savedDoc));

      const savedSettings = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings) as Partial<PlantSettings>;
        queueMicrotask(() =>
          setSettings({
            ...DEFAULT_PLANT_SETTINGS,
            ...parsed,
            thresholds: {
              ...DEFAULT_PLANT_SETTINGS.thresholds,
              ...(parsed.thresholds ?? {}),
            },
          })
        );
      }

      const savedLogs = localStorage.getItem(STORAGE_KEY_LOGS);
      if (savedLogs) {
        const parsed = JSON.parse(savedLogs) as GensetLogRecord[];
        if (Array.isArray(parsed)) {
          queueMicrotask(() => {
            setRecords(parsed);
            setDataSource("local");
            const hm = getLastHourMeter("GS-1", parsed);
            setForm((prev) => ({
              ...prev,
              hourMeter: Number((hm + 1).toFixed(1)),
            }));
          });
        }
      }
    } catch {
      // Ignore malformed local storage
    }

    // Restore server-verified Supervisor session
    fetch("/api/auth")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.role === "supervisor") {
          setUserRole("supervisor");
          setSupervisorName(data.actorName || "Supervisor");
        }
      })
      .catch(() => {});

    fetch("/api/logs")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        if (typeof data.supabaseEnabled === "boolean") {
          setSupabaseEnabled(data.supabaseEnabled);
        }
        if (
          Array.isArray(data.records) &&
          (data.source === "supabase" || data.source === "server")
        ) {
          setRecords(data.records);
          setDataSource(data.source);
          localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(data.records));
        }
      })
      .catch(() => {});

    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.settings && data.source !== "default") {
          setSettings(data.settings);
          localStorage.setItem(
            STORAGE_KEY_SETTINGS,
            JSON.stringify(data.settings)
          );
        }
      })
      .catch(() => {});

    fetch("/api/maintenance")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.records)) {
          setPmRecords(data.records);
        }
      })
      .catch(() => {});

    refreshAuditLogs();
  }, [refreshAuditLogs]);

  useEffect(() => {
    if (!simulating) return;
    const timer = setInterval(() => {
      setForm((prev) => {
        const jitter = (
          val: number,
          span: number,
          min: number,
          max: number,
          dec: number
        ) =>
          Number(
            Math.min(
              max,
              Math.max(min, val + (Math.random() * 2 - 1) * span)
            ).toFixed(dec)
          );
        return {
          ...prev,
          voltR: jitter(prev.voltR, 0.8, 392, 408, 1),
          voltS: jitter(prev.voltS, 0.8, 392, 408, 1),
          voltT: jitter(prev.voltT, 0.8, 392, 408, 1),
          ampR: jitter(prev.ampR, 4, 340, 490, 1),
          ampS: jitter(prev.ampS, 4, 340, 490, 1),
          ampT: jitter(prev.ampT, 4, 340, 490, 1),
          kw:
            GENSET_UNITS[prev.unitId].kwMode === "direct"
              ? jitter(prev.kw, 3.5, 180, 340, 1)
              : prev.kw,
          freq: jitter(prev.freq, 0.04, 49.7, 50.3, 2),
          oilPressure: jitter(prev.oilPressure, 4, 340, 415, 0),
          temp: jitter(prev.temp, 0.4, 76, 88, 1),
          rpm: jitter(prev.rpm, 3, 1492, 1508, 0),
        };
      });
    }, 1400);
    return () => clearInterval(timer);
  }, [simulating]);

  const handleLogoutSupervisor = async () => {
    try {
      await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
    } catch {}
    setUserRole("operator");
    setSupervisorName("");
    refreshAuditLogs();
    showToast("Sesi Supervisor ditutup — beralih ke Mode Operator.");
  };

  const persistRecords = async (
    nextRecords: GensetLogRecord[],
    apiPayload: Record<string, unknown>
  ): Promise<boolean> => {
    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiPayload),
      });
      if (res.status === 401) {
        setUserRole("operator");
        setSupervisorName("");
        setRoleModalOpen(true);
        showToast("Sesi Supervisor diperlukan untuk aksi ini.");
        return false;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          records?: GensetLogRecord[];
          source?: "supabase" | "server" | "local" | "default";
        };
        const finalList = Array.isArray(data.records)
          ? data.records
          : nextRecords;
        setRecords(finalList);
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(finalList));
        if (data.source && apiPayload.action !== "reset") {
          setDataSource(data.source === "default" ? "starter" : data.source);
        } else if (apiPayload.action === "reset") {
          setDataSource("starter");
        }
        refreshAuditLogs();
        if (sheetsScriptUrl && isOnline) {
          pushLogsToAppsScript(sheetsScriptUrl, finalList).catch(() => {});
        }
        return true;
      }
    } catch {
      // Offline fallback for non-destructive local storage
      setRecords(nextRecords);
      setDataSource("local");
      try {
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(nextRecords));
      } catch {}
      return true;
    }
    return false;
  };

  const handleSaveSettings = async (next: PlantSettings) => {
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: next }),
      });
      if (res.status === 401) {
        setUserRole("operator");
        setSupervisorName("");
        setRoleModalOpen(true);
        showToast("Sesi Supervisor berakhir. Silakan login ulang.");
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { settings?: PlantSettings };
        const saved = data.settings ?? next;
        setSettings(saved);
        localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(saved));
        refreshAuditLogs();
        showToast("Pengaturan threshold, PM & notifikasi berhasil disimpan.");
      }
    } catch {
      showToast("Gagal menyimpan pengaturan ke server.");
    }
  };

  const handleCreatePmRecord = async (draft: {
    date: string;
    unitId: GensetId;
    pmTier: PmServiceTier;
    hourMeter: number;
    technician: string;
    vendorOrTeam: string;
    partsReplaced: string[];
    oilLiters: number;
    notes: string;
  }): Promise<boolean> => {
    try {
      const res = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", record: draft }),
      });
      if (res.status === 401) {
        setUserRole("operator");
        setSupervisorName("");
        setRoleModalOpen(true);
        showToast("Sesi Supervisor diperlukan untuk mencatat PM.");
        return false;
      }
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        showToast(err.error ?? "Gagal mencatat service PM.");
        return false;
      }
      const data = (await res.json()) as {
        records?: PmServiceRecord[];
        settings?: PlantSettings | null;
      };
      if (Array.isArray(data.records)) setPmRecords(data.records);
      if (data.settings) {
        setSettings(data.settings);
        localStorage.setItem(
          STORAGE_KEY_SETTINGS,
          JSON.stringify(data.settings)
        );
      }
      refreshAuditLogs();
      showToast(
        `${draft.pmTier} ${GENSET_UNITS[draft.unitId].name} berhasil dicatat ke Logbook PM.`
      );
      return true;
    } catch {
      showToast("Gagal menghubungi server maintenance.");
      return false;
    }
  };

  const handleDeletePmRecord = async (id: string) => {
    try {
      const res = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id }),
      });
      if (res.status === 401) {
        setUserRole("operator");
        setSupervisorName("");
        setRoleModalOpen(true);
        showToast("Sesi Supervisor diperlukan.");
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { records?: PmServiceRecord[] };
        if (Array.isArray(data.records)) setPmRecords(data.records);
        refreshAuditLogs();
        showToast("Catatan service PM dihapus.");
      }
    } catch {
      showToast("Gagal menghapus catatan PM.");
    }
  };

  const effectiveKw = useMemo(
    () =>
      getEffectiveKw(
        form.unitId,
        form.voltR,
        form.voltS,
        form.voltT,
        form.ampR,
        form.ampS,
        form.ampT,
        form.pf,
        form.kw
      ),
    [form]
  );

  const loadPct = useMemo(
    () => calculateLoadPct(effectiveKw, form.unitId),
    [effectiveKw, form.unitId]
  );

  const liveAnomalies = useMemo(() => {
    const spec = GENSET_UNITS[form.unitId];
    return evaluateAnomalies(
      {
        unitId: form.unitId,
        voltR: form.voltR,
        voltS: form.voltS,
        voltT: form.voltT,
        ampR: form.ampR,
        ampS: form.ampS,
        ampT: form.ampT,
        kw: effectiveKw,
        freq: form.freq,
        oilPressure: form.oilPressure,
        temp: form.temp,
        rpm: form.rpm,
        batteryVdc: spec.hasBatteryVdc ? form.batteryVdc : null,
        fuelLevelPct: form.fuelLevelPct,
        downtimeMinutes: form.downtimeMinutes,
        equipment: form.equipment,
      },
      settings.thresholds[form.unitId]
    );
  }, [form, effectiveKw, settings.thresholds]);

  const lastHmForUnit = useMemo(
    () => getLastHourMeter(form.unitId, records),
    [form.unitId, records]
  );

  const availableMonths = useMemo(() => getAvailableMonths(records), [records]);

  const dashboardAnalytics = useMemo(
    () =>
      computeMonthlyAnalytics(records, selectedMonth, selectedUnit, settings),
    [records, selectedMonth, selectedUnit, settings]
  );

  const reportAnalytics = useMemo(
    () => computeMonthlyAnalytics(records, selectedMonth, "ALL", settings),
    [records, selectedMonth, settings]
  );

  const pmList = useMemo(
    () => reportAnalytics.unitStats.map((u) => u.pmStatus),
    [reportAnalytics.unitStats]
  );

  const totalOpenFindings = useMemo(
    () =>
      records.filter((r) => r.anomalies.length > 0 && !r.findingResolved)
        .length,
    [records]
  );

  const handleSelectUnit = (unitId: GensetId) => {
    const hm = getLastHourMeter(unitId, records);
    setForm((prev) => ({
      ...prev,
      unitId,
      hourMeter: Number((hm + 1).toFixed(1)),
    }));
  };

  const handleFieldChange = <K extends keyof GensetFormState>(
    key: K,
    value: GensetFormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleEquipment = (key: EquipmentCheckKey) => {
    setForm((prev) => ({
      ...prev,
      equipment: {
        ...prev.equipment,
        [key]: !prev.equipment[key],
      },
    }));
  };

  const handleSetAllEquipmentNormal = () => {
    setForm((prev) => ({
      ...prev,
      equipment: { ...DEFAULT_EQUIPMENT_CHECKS },
    }));
    showToast("Seluruh 6 item pengecekan equipment diset NORMAL.");
  };

  const handleOpenPmFromTab1 = (unitId: GensetId) => {
    setPreselectedPmUnit(unitId);
    setActiveTab("maintenance");
  };

  const handleResetForm = () => {
    setForm(createDefaultFormState(form.unitId, records, form.date, form.time));
    showToast("Nilai form dikembalikan ke standar nominal.");
  };

  const commitSaveTelemetry = async () => {
    const spec = GENSET_UNITS[form.unitId];
    const newRecord: GensetLogRecord = {
      id: `log-${Date.now()}`,
      date: form.date,
      time: form.time,
      shift: form.shift,
      unitId: form.unitId,
      mode: spec.mode,
      operator: form.operator.trim() || "Operator Shift",
      voltR: form.voltR,
      voltS: form.voltS,
      voltT: form.voltT,
      voltN: form.voltN,
      ampR: form.ampR,
      ampS: form.ampS,
      ampT: form.ampT,
      ampN: form.ampN,
      kw: effectiveKw,
      freq: form.freq,
      pf: form.pf,
      pfType: form.pfType,
      oilPressure: form.oilPressure,
      temp: form.temp,
      rpm: form.rpm,
      batteryVdc: spec.hasBatteryVdc ? form.batteryVdc : null,
      hourMeter: form.hourMeter,
      fuelLevelPct: form.fuelLevelPct,
      fuelRefillLiters: form.fuelRefillLiters,
      downtimeMinutes: form.downtimeMinutes,
      equipment: { ...form.equipment },
      notes: form.notes.trim(),
      photoDataUrl: form.photoDataUrl,
      anomalies: liveAnomalies,
      findingResolved: false,
    };

    const nextRecords = [...records, newRecord];
    const ok = await persistRecords(nextRecords, {
      action: "upsert",
      record: newRecord,
    });
    if (!ok) return;

    setSelectedMonth(newRecord.date.slice(0, 7));

    if (
      settings.autoAlertCritical &&
      settings.telegramBotToken &&
      settings.telegramChatId &&
      isCriticalAnomaly(liveAnomalies)
    ) {
      fetch("/api/alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken: settings.telegramBotToken,
          chatId: settings.telegramChatId,
          message: `🚨 *ALERT KRITIS GENSET — ${spec.name}*\n${formatWhatsAppShiftReport(form, effectiveKw, liveAnomalies)}`,
        }),
      }).catch(() => {});
    }

    setForm((prev) => ({
      ...prev,
      hourMeter: Number((newRecord.hourMeter + 1).toFixed(1)),
      fuelRefillLiters: 0,
      downtimeMinutes: 0,
      notes: "",
      photoDataUrl: null,
    }));
    showToast(
      `Data ${spec.name} (${effectiveKw.toFixed(1)} kW) berhasil disimpan & tercatat di Audit Trail.`
    );
  };

  const handleSaveTelemetryClick = () => {
    if (form.hourMeter < lastHmForUnit) {
      setHmConfirmOpen(true);
      return;
    }
    commitSaveTelemetry();
  };

  const handleUpsertRecord = async (record: GensetLogRecord) => {
    const exists = records.some((r) => r.id === record.id);
    const nextRecords = exists
      ? records.map((r) => (r.id === record.id ? record : r))
      : [...records, record];
    const ok = await persistRecords(nextRecords, { action: "upsert", record });
    if (ok) {
      showToast(
        exists ? "Record monitoring diperbarui." : "Record baru ditambahkan."
      );
    }
  };

  const handleDeleteRecord = async (id: string) => {
    const nextRecords = records.filter((r) => r.id !== id);
    const ok = await persistRecords(nextRecords, { action: "delete", id });
    if (ok) showToast("Record monitoring dihapus.");
  };

  const handleToggleFindingStatus = async (id: string) => {
    const target = records.find((r) => r.id === id);
    if (!target) return;
    const updated: GensetLogRecord = {
      ...target,
      findingResolved: !target.findingResolved,
    };
    const nextRecords = records.map((r) => (r.id === id ? updated : r));
    const ok = await persistRecords(nextRecords, {
      action: "upsert",
      record: updated,
    });
    if (ok) {
      showToast(
        updated.findingResolved
          ? "Status temuan ditandai Selesai (Resolved)."
          : "Status temuan dibuka kembali (Open)."
      );
    }
  };

  const handleCopyShiftWa = async () => {
    const text = formatWhatsAppShiftReport(form, effectiveKw, liveAnomalies);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedWa(true);
    showToast("Laporan shift WhatsApp berhasil disalin.");
    setTimeout(() => setCopiedWa(false), 2000);
  };

  const handleCopyMonthlyWa = async () => {
    const text = formatWhatsAppMonthlyReport(
      formatMonthLabel(selectedMonth),
      reportAnalytics
    );
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedMonthlyWa(true);
    showToast("Ringkasan bulanan WhatsApp berhasil disalin.");
    setTimeout(() => setCopiedMonthlyWa(false), 2000);
  };

  const handleExportExcel = () => {
    const suffix = selectedMonth === "ALL" ? "semua_periode" : selectedMonth;
    exportLogsToExcel(
      records,
      reportAnalytics,
      `monitoring_genset_ajt_${suffix}.xlsx`
    );
    showToast("File Excel (.xlsx) berhasil diunduh.");
  };

  const handleExportCsv = () => {
    const csv = recordsToCsv(records);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `monitoring_genset_ajt_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("File CSV berhasil diunduh.");
  };

  const handleFileImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMobileMenuOpen(false);
    try {
      const buffer = await file.arrayBuffer();
      const imported = parseSpreadsheetBuffer(buffer);
      if (imported.length === 0) {
        showToast(
          "Tidak ada baris valid. Pastikan kolom Unit (GS-1/GS-2/GS-3) & Tanggal tersedia."
        );
        return;
      }
      const nextRecords = [...records, ...imported];
      const ok = await persistRecords(nextRecords, {
        action: "replace",
        records: nextRecords,
      });
      if (ok) {
        showToast(`Berhasil mengimpor ${imported.length} log dari Excel / CSV.`);
      }
    } catch {
      showToast("Gagal membaca file Excel / CSV.");
    } finally {
      e.target.value = "";
    }
  };

  const handleImportJson = async (imported: GensetLogRecord[]) => {
    const ok = await persistRecords(imported, {
      action: "replace",
      records: imported,
    });
    if (ok) {
      showToast(`Berhasil memuat ${imported.length} record dari backup JSON.`);
    }
  };

  const handleClearAll = async () => {
    const ok = await persistRecords([], { action: "clear" });
    if (ok) showToast("Seluruh log monitoring telah dikosongkan.");
  };

  const handleConfirmReset = async () => {
    const ok = await persistRecords(DEFAULT_GENSET_LOGS, { action: "reset" });
    setResetModalOpen(false);
    setMobileMenuOpen(false);
    if (ok) showToast("Data dikembalikan ke 12 record starter terkalibrasi.");
  };

  const handleToggleSimulation = () => {
    setSimulating((prev) => {
      const next = !prev;
      showToast(
        next
          ? "Simulasi telemetry aktif — sensor berfluktuasi otomatis."
          : "Simulasi telemetry real-time dihentikan."
      );
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-24 text-slate-900 md:pb-14">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleFileImport}
        className="hidden"
      />

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed top-16 right-4 left-4 z-50 mx-auto flex max-w-md items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/95 px-4 py-3 text-xs font-medium text-white shadow-2xl backdrop-blur-md sm:left-auto">
          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Server-Verified Supervisor Login Modal */}
      <RoleLoginModal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        onAuthenticated={(actorName) => {
          setUserRole("supervisor");
          setSupervisorName(actorName);
          refreshAuditLogs();
          showToast(
            `Mode Supervisor aktif (${actorName}) — sesi server-side berlaku 12 jam.`
          );
        }}
      />

      {/* Plant Settings Modal */}
      <PlantSettingsModal
        open={settingsModalOpen}
        settings={settings}
        supabaseEnabled={supabaseEnabled}
        onClose={() => setSettingsModalOpen(false)}
        onSaveSettings={handleSaveSettings}
        onNotify={showToast}
      />

      {/* Hour Meter Rollback Confirmation Modal */}
      {hmConfirmOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setHmConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-extrabold text-rose-900">
              Konfirmasi Hour Meter Mundur
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Hour Meter yang diinput (
              <strong>{form.hourMeter.toFixed(1)} Jam</strong>) lebih kecil dari
              catatan terakhir unit {GENSET_UNITS[form.unitId].name} (
              <strong>{lastHmForUnit.toFixed(1)} Jam</strong>). Apakah Anda
              yakin angka odometer ini sudah benar?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setHmConfirmOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                onClick={() => {
                  setHmConfirmOpen(false);
                  commitSaveTelemetry();
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                Ya, Tetap Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Google Sheets Sync Modal */}
      <GoogleSheetsModal
        open={sheetsModalOpen}
        scriptUrl={sheetsScriptUrl}
        sheetUrl={sheetsDocUrl}
        records={records}
        onClose={() => setSheetsModalOpen(false)}
        onSaveConnection={(scriptUrl, docUrl) => {
          setSheetsScriptUrl(scriptUrl);
          setSheetsDocUrl(docUrl);
          localStorage.setItem(STORAGE_KEY_SHEETS_URL, scriptUrl);
          if (docUrl) localStorage.setItem(STORAGE_KEY_SHEET_LINK, docUrl);
        }}
        onDisconnect={() => {
          setSheetsScriptUrl("");
          setSheetsDocUrl("");
          localStorage.removeItem(STORAGE_KEY_SHEETS_URL);
          localStorage.removeItem(STORAGE_KEY_SHEET_LINK);
          showToast("Koneksi Google Sheets diputuskan.");
        }}
        onPullRecords={handleImportJson}
        onNotify={showToast}
      />

      {/* Mobile Bottom Action Sheet Menu */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="pb-safe w-full rounded-t-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200" />
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Menu Monitoring Genset
                </h3>
                <p className="text-[11px] text-slate-500">
                  Mode:{" "}
                  {userRole === "supervisor"
                    ? `Supervisor (${supervisorName || "Aktif"})`
                    : "Operator"}{" "}
                  • {records.length} log
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (userRole === "supervisor") {
                    handleLogoutSupervisor();
                  } else {
                    setRoleModalOpen(true);
                  }
                }}
                className="flex w-full items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-left text-xs font-bold text-white"
              >
                {userRole === "supervisor" ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                ) : (
                  <KeyRound className="h-4 w-4 text-amber-300" />
                )}
                {userRole === "supervisor"
                  ? "Logout Supervisor (Ke Mode Operator)"
                  : "Login Mode Supervisor (PIN)"}
              </button>

              {userRole === "supervisor" && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSettingsModalOpen(true);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-left text-xs font-bold text-amber-950 ring-1 ring-amber-200"
                >
                  <Settings className="h-4 w-4 text-amber-600" />
                  Pengaturan Threshold, PM & PIN
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSheetsModalOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-xl bg-sky-50 px-4 py-3 text-left text-xs font-semibold text-sky-900 ring-1 ring-sky-200"
              >
                <Cloud className="h-4 w-4 text-sky-600" />
                {sheetsScriptUrl
                  ? "Google Sheets: Terhubung"
                  : "Sinkronisasi Google Sheets"}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-left text-xs font-semibold text-slate-800 ring-1 ring-slate-200"
              >
                <Upload className="h-4 w-4 text-sky-600" />
                Import Logsheet Excel / CSV
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleExportExcel();
                }}
                className="flex w-full items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-left text-xs font-semibold text-slate-800 ring-1 ring-slate-200"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                Export Laporan Excel (.xlsx)
              </button>

              {userRole === "supervisor" && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setResetModalOpen(true);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl bg-rose-50 px-4 py-3 text-left text-xs font-semibold text-rose-700 ring-1 ring-rose-200"
                >
                  <RotateCcw className="h-4 w-4 text-rose-600" />
                  Reset ke Data Contoh Default
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {resetModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setResetModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Reset ke Data Contoh?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Data log saat ini akan diganti dengan{" "}
                  <strong>
                    {DEFAULT_GENSET_LOGS.length} record starter terkalibrasi
                  </strong>{" "}
                  (GS-1, GS-2, GS-3).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Ya, Reset Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact 1-Row Sticky Top App Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3.5 sm:h-16 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Image
              src="/adaro-logo.png"
              alt="Logo Adaro"
              width={844}
              height={241}
              priority
              className="h-6 w-auto shrink-0 object-contain sm:h-7"
            />
            <div className="h-7 w-px shrink-0 bg-slate-200" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
                  <span className="sm:hidden">Genset AJT</span>
                  <span className="hidden sm:inline">
                    Sistem Monitoring & Auto-Reporting Genset
                  </span>
                </h1>
                <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 ring-1 ring-slate-200 xl:inline-block">
                  PT ADARO JASA TIRTA
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    supabaseEnabled
                      ? "bg-emerald-500"
                      : isOnline
                        ? "bg-sky-500"
                        : "bg-amber-500"
                  }`}
                />
                <span className="truncate">
                  {records.length} Log
                  <span className="hidden sm:inline">
                    {" "}
                    • {supabaseEnabled ? "Cloud Supabase" : "Local & Sheets"}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Mobile Compact Actions */}
          <div className="flex shrink-0 items-center gap-1.5 md:hidden">
            <button
              type="button"
              onClick={handleCopyShiftWa}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white shadow-xs active:scale-95"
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
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menu lainnya"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:scale-95"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </div>

          {/* Desktop Full Toolbar */}
          <div className="hidden items-center gap-2 md:flex">
            {/* Role Pill */}
            <button
              type="button"
              onClick={() => {
                if (userRole === "supervisor") {
                  handleLogoutSupervisor();
                } else {
                  setRoleModalOpen(true);
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                userRole === "supervisor"
                  ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {userRole === "supervisor" ? (
                <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
              ) : (
                <KeyRound className="h-3.5 w-3.5 text-slate-500" />
              )}
              {userRole === "supervisor"
                ? supervisorName || "Supervisor"
                : "Operator"}
            </button>

            {userRole === "supervisor" && (
              <button
                type="button"
                onClick={() => setSettingsModalOpen(true)}
                title="Pengaturan Threshold, PM & PIN"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setSheetsModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                sheetsScriptUrl
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Cloud className="h-3.5 w-3.5" />
              {sheetsScriptUrl ? "Sheets" : "Sync"}
            </button>

            <button
              type="button"
              onClick={handleCopyShiftWa}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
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
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
            >
              <Upload className="h-3.5 w-3.5" />
              Import
            </button>

            {userRole === "supervisor" && (
              <button
                type="button"
                onClick={() => setResetModalOpen(true)}
                title="Reset ke Data Contoh"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Sticky Live Telemetry Dock */}
      {activeTab === "input" && (
        <div className="no-print sticky top-14 z-20 border-b border-slate-800 bg-slate-900 px-3.5 py-2 text-white shadow-md lg:hidden">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-2 tabular-nums">
            <div className="flex items-center justify-between rounded-lg bg-white/10 px-2.5 py-1.5">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-sky-300">
                  {GENSET_UNITS[form.unitId].name} (
                  {GENSET_UNITS[form.unitId].mode})
                </div>
                <div className="text-sm font-black leading-tight">
                  {effectiveKw.toFixed(1)}{" "}
                  <span className="text-[10px] font-medium text-sky-200">
                    kW
                  </span>
                </div>
              </div>
              <div className="shrink-0 text-right text-[10px] leading-tight text-slate-200">
                <div className="whitespace-nowrap font-bold">
                  {loadPct.toFixed(0)}% Cap
                </div>
                <div className="whitespace-nowrap text-sky-200">
                  {form.freq.toFixed(2)} Hz
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-white/10 px-2.5 py-1.5">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                  Engine & BBM
                </div>
                <div className="text-sm font-black leading-tight">
                  {form.temp.toFixed(1)}°C{" "}
                  <span className="text-[10px] font-medium text-slate-300">
                    • {form.fuelLevelPct}%
                  </span>
                </div>
              </div>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                  liveAnomalies.length === 0
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-rose-500/25 text-rose-300"
                }`}
              >
                {liveAnomalies.length === 0
                  ? "AMAN"
                  : `${liveAnomalies.length} TEMUAN`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl space-y-5 px-3.5 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        {/* Desktop 5-Tab Navigation Bar */}
        <div className="no-print hidden items-center justify-between gap-4 md:flex">
          <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveTab("input")}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "input"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Zap className="h-4 w-4" />
              Telemetry
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("dashboard")}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "dashboard"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              Dashboard & Analisa
              {totalOpenFindings > 0 && (
                <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                  {totalOpenFindings}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("maintenance")}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "maintenance"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Wrench className="h-4 w-4" />
              Maintenance & Audit
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("report")}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "report"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <FileText className="h-4 w-4" />
              Laporan Bulanan
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("logs")}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "logs"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Database className="h-4 w-4" />
              Data ({records.length})
            </button>
          </div>

          <div className="hidden items-center gap-2 text-[11px] font-medium text-slate-500 xl:flex">
            <span className="font-mono">
              Rumus 3-Phase: (√3 × V × I × Cos φ) / 1000
            </span>
          </div>
        </div>

        {/* Starter Dataset Banner */}
        {IS_STARTER_DATASET &&
          dataSource === "starter" &&
          activeTab !== "input" &&
          activeTab !== "maintenance" && (
            <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950">
              <span className="flex items-center gap-2">
                <Activity className="h-4 w-4 shrink-0 text-sky-600" />
                <span>
                  Menampilkan{" "}
                  <strong>{DEFAULT_GENSET_LOGS.length} log contoh</strong> untuk
                  pratinjau grafik multi-unit, SLA & PM countdown.
                </span>
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 font-bold text-white hover:bg-sky-700"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Excel / CSV
              </button>
            </div>
          )}

        {/* TAB 1 */}
        {activeTab === "input" && (
          <TelemetryInputTab
            form={form}
            effectiveKw={effectiveKw}
            anomalies={liveAnomalies}
            lastHm={lastHmForUnit}
            unitThreshold={settings.thresholds[form.unitId]}
            pmList={pmList}
            userRole={userRole}
            simulating={simulating}
            copiedWa={copiedWa}
            onToggleSimulation={handleToggleSimulation}
            onSelectUnit={handleSelectUnit}
            onChangeField={handleFieldChange}
            onToggleEquipment={handleToggleEquipment}
            onSetAllEquipmentNormal={handleSetAllEquipmentNormal}
            onMarkPmCompleted={handleOpenPmFromTab1}
            onResetForm={handleResetForm}
            onCopyWa={handleCopyShiftWa}
            onSaveRecord={handleSaveTelemetryClick}
            onNotify={showToast}
          />
        )}

        {/* TAB 2 */}
        {activeTab === "dashboard" && (
          <AnalyticsDashboardTab
            analytics={dashboardAnalytics}
            availableMonths={availableMonths}
            selectedMonth={selectedMonth}
            selectedUnit={selectedUnit}
            userRole={userRole}
            onChangeMonth={setSelectedMonth}
            onChangeUnit={setSelectedUnit}
            onToggleFindingStatus={handleToggleFindingStatus}
            onRequestSupervisor={() => setRoleModalOpen(true)}
            onExportExcel={handleExportExcel}
            onExportCsv={handleExportCsv}
            onGoToLogs={() => setActiveTab("logs")}
          />
        )}

        {/* TAB 3: MAINTENANCE LOGBOOK & AUDIT TRAIL */}
        {activeTab === "maintenance" && (
          <MaintenanceAuditTab
            pmList={pmList}
            pmRecords={pmRecords}
            auditLogs={auditLogs}
            userRole={userRole}
            preselectedPmUnit={preselectedPmUnit}
            onClearPreselectedPmUnit={() => setPreselectedPmUnit(null)}
            onRequestSupervisor={() => setRoleModalOpen(true)}
            onCreatePmRecord={handleCreatePmRecord}
            onDeletePmRecord={handleDeletePmRecord}
            onRefreshAudit={refreshAuditLogs}
          />
        )}

        {/* TAB 4: LAPORAN BULANAN */}
        {activeTab === "report" && (
          <MonthlyReportTab
            analytics={reportAnalytics}
            availableMonths={availableMonths}
            selectedMonth={selectedMonth}
            copiedMonthlyWa={copiedMonthlyWa}
            onChangeMonth={setSelectedMonth}
            onCopyMonthlyWa={handleCopyMonthlyWa}
            onExportExcel={handleExportExcel}
          />
        )}

        {/* TAB 5: DATA MENTAH */}
        {activeTab === "logs" && (
          <RawLogsTab
            records={records}
            selectedMonth={selectedMonth}
            availableMonths={availableMonths}
            userRole={userRole}
            settings={settings}
            onRequestSupervisor={() => setRoleModalOpen(true)}
            onUpsertRecord={handleUpsertRecord}
            onDeleteRecord={handleDeleteRecord}
            onExportExcel={handleExportExcel}
            onExportCsv={handleExportCsv}
            onImportJson={handleImportJson}
            onOpenSheetsModal={() => setSheetsModalOpen(true)}
            onClearAll={handleClearAll}
          />
        )}
      </main>

      {/* Mobile 5-Tab Bottom App Bar */}
      <nav className="no-print pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur-md md:hidden">
        <div className="grid grid-cols-5 px-1 py-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("input")}
            className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
              activeTab === "input"
                ? "bg-sky-50 text-sky-700"
                : "text-slate-500"
            }`}
          >
            <Zap className="h-4 w-4" />
            Telemetry
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("dashboard")}
            className={`relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
              activeTab === "dashboard"
                ? "bg-sky-50 text-sky-700"
                : "text-slate-500"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Analisa
            {totalOpenFindings > 0 && (
              <span className="absolute top-1 right-3 h-2 w-2 rounded-full bg-rose-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("maintenance")}
            className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
              activeTab === "maintenance"
                ? "bg-sky-50 text-sky-700"
                : "text-slate-500"
            }`}
          >
            <Wrench className="h-4 w-4" />
            PM/Audit
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("report")}
            className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
              activeTab === "report"
                ? "bg-sky-50 text-sky-700"
                : "text-slate-500"
            }`}
          >
            <FileText className="h-4 w-4" />
            Laporan
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("logs")}
            className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
              activeTab === "logs"
                ? "bg-sky-50 text-sky-700"
                : "text-slate-500"
            }`}
          >
            <Database className="h-4 w-4" />
            Data ({records.length})
          </button>
        </div>
      </nav>
    </div>
  );
}
