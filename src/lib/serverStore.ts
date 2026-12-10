import { promises as fs } from "fs";
import os from "os";
import path from "path";
import {
  DEFAULT_PLANT_SETTINGS,
  DEFAULT_UNIT_THRESHOLDS,
} from "@/lib/gensetSpecs";
import {
  fetchAuditFromSupabase,
  fetchPmFromSupabase,
  fetchSettingsFromSupabase,
  insertAuditToSupabase,
  isSupabaseConfigured,
  saveSettingsToSupabase,
} from "@/lib/supabaseRest";
import {
  AuditActionType,
  AuditLogEntry,
  GensetId,
  PlantSettings,
  PmServiceRecord,
  UserRole,
} from "@/types/genset";

export const SERVER_DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "genset-ajt-data")
    : path.join(process.cwd(), "data");

const SETTINGS_FILE = path.join(SERVER_DATA_DIR, "plant-settings.json");
const AUDIT_FILE = path.join(SERVER_DATA_DIR, "audit-logs.json");
const PM_FILE = path.join(SERVER_DATA_DIR, "pm-maintenance.json");

export const DEFAULT_PM_RECORDS: PmServiceRecord[] = [
  {
    id: "pm-seed-1",
    date: "2026-11-12",
    unitId: "GS-1",
    pmTier: "PM 250",
    hourMeter: 1200,
    technician: "Dedi Kurniawan",
    vendorOrTeam: "Tim Mekanik PT Adaro Jasa Tirta",
    partsReplaced: ["Oli Engine 15W-40", "Filter Oli", "Filter Solar (Fuel)"],
    oilLiters: 42,
    notes: "Service rutin PM 250 jam, pembersihan filter udara & cek kekencangan belt.",
    loggedBy: "Supervisor WTP",
    createdAt: "2026-11-12T09:30:00.000Z",
  },
  {
    id: "pm-seed-2",
    date: "2026-11-18",
    unitId: "GS-2",
    pmTier: "PM 500",
    hourMeter: 1250,
    technician: "Dedi Kurniawan",
    vendorOrTeam: "Tim Mekanik PT Adaro Jasa Tirta",
    partsReplaced: [
      "Oli Engine 15W-40",
      "Filter Oli",
      "Filter Solar (Fuel)",
      "Filter Udara",
      "Coolant Radiator",
    ],
    oilLiters: 42,
    notes: "Service PM 500 jam lengkap termasuk flushing coolant radiator.",
    loggedBy: "Supervisor WTP",
    createdAt: "2026-11-18T11:15:00.000Z",
  },
  {
    id: "pm-seed-3",
    date: "2026-11-24",
    unitId: "GS-3",
    pmTier: "PM 250",
    hourMeter: 1920,
    technician: "Teknisi Diamond Hire",
    vendorOrTeam: "Vendor Diamond Hire",
    partsReplaced: ["Oli Engine 15W-40", "Filter Oli", "Filter Solar (Fuel)"],
    oilLiters: 48,
    notes: "Preventive maintenance berkala unit sewa 550 kVA nonstop.",
    loggedBy: "Supervisor WTP",
    createdAt: "2026-11-24T15:00:00.000Z",
  },
];

export const DEFAULT_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: "aud-seed-1",
    timestamp: "2026-12-04T09:15:00.000Z",
    actor: "Supervisor WTP",
    role: "supervisor",
    action: "RESOLVE_FINDING",
    unitId: "GS-1",
    summary: "Menutup temuan fisik Kondisi Vanbelt pada GS-1 (penggantian selesai).",
  },
  {
    id: "aud-seed-2",
    timestamp: "2026-11-24T15:00:00.000Z",
    actor: "Supervisor WTP",
    role: "supervisor",
    action: "RECORD_PM",
    unitId: "GS-3",
    summary: "Mencatat PM 250 GS-3 pada HM 1920.0 Jam (Vendor Diamond Hire).",
  },
];

export function mergePlantSettings(
  raw: Partial<PlantSettings> | null,
  fallbackPin?: string
): PlantSettings {
  const defaultPin =
    process.env.SUPERVISOR_PIN?.trim() ||
    fallbackPin ||
    DEFAULT_PLANT_SETTINGS.supervisorPin ||
    "1234";
  if (!raw) {
    return { ...DEFAULT_PLANT_SETTINGS, supervisorPin: defaultPin };
  }
  return {
    supervisorPin:
      typeof raw.supervisorPin === "string" && raw.supervisorPin.trim().length >= 4
        ? raw.supervisorPin.trim()
        : defaultPin,
    telegramBotToken:
      typeof raw.telegramBotToken === "string" ? raw.telegramBotToken.trim() : "",
    telegramChatId:
      typeof raw.telegramChatId === "string" ? raw.telegramChatId.trim() : "",
    autoAlertCritical: Boolean(raw.autoAlertCritical),
    thresholds: {
      "GS-1": {
        ...DEFAULT_UNIT_THRESHOLDS["GS-1"],
        ...(raw.thresholds?.["GS-1"] ?? {}),
      },
      "GS-2": {
        ...DEFAULT_UNIT_THRESHOLDS["GS-2"],
        ...(raw.thresholds?.["GS-2"] ?? {}),
      },
      "GS-3": {
        ...DEFAULT_UNIT_THRESHOLDS["GS-3"],
        ...(raw.thresholds?.["GS-3"] ?? {}),
      },
    },
  };
}

export function stripSecretSettings(settings: PlantSettings): PlantSettings {
  return {
    thresholds: settings.thresholds,
    telegramBotToken: settings.telegramBotToken,
    telegramChatId: settings.telegramChatId,
    autoAlertCritical: settings.autoAlertCritical,
  };
}

export async function readServerSettings(): Promise<{
  settings: PlantSettings;
  source: "supabase" | "server" | "default";
}> {
  if (isSupabaseConfigured()) {
    const cloud = await fetchSettingsFromSupabase();
    if (cloud) {
      return { settings: mergePlantSettings(cloud), source: "supabase" };
    }
  }
  try {
    const raw = await fs.readFile(SETTINGS_FILE, "utf-8");
    return {
      settings: mergePlantSettings(JSON.parse(raw) as Partial<PlantSettings>),
      source: "server",
    };
  } catch {
    return { settings: mergePlantSettings(null), source: "default" };
  }
}

export async function writeServerSettings(
  next: PlantSettings
): Promise<PlantSettings> {
  if (isSupabaseConfigured()) {
    await saveSettingsToSupabase(next);
  }
  try {
    await fs.mkdir(SERVER_DATA_DIR, { recursive: true });
    await fs.writeFile(SETTINGS_FILE, JSON.stringify(next, null, 2), "utf-8");
  } catch {
    // Ignore readonly serverless fs
  }
  return next;
}

export async function readAuditLogs(): Promise<AuditLogEntry[]> {
  if (isSupabaseConfigured()) {
    const cloud = await fetchAuditFromSupabase();
    if (cloud !== null) {
      return cloud.length > 0 ? cloud : DEFAULT_AUDIT_LOGS;
    }
  }
  try {
    const raw = await fs.readFile(AUDIT_FILE, "utf-8");
    const parsed = JSON.parse(raw) as AuditLogEntry[];
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Not created yet
  }
  return DEFAULT_AUDIT_LOGS;
}

export async function appendAuditLog(entry: {
  actor: string;
  role: UserRole;
  action: AuditActionType;
  unitId?: GensetId;
  summary: string;
}): Promise<AuditLogEntry> {
  const full: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor: entry.actor || (entry.role === "supervisor" ? "Supervisor" : "Operator"),
    role: entry.role,
    action: entry.action,
    unitId: entry.unitId,
    summary: entry.summary,
  };

  if (isSupabaseConfigured()) {
    await insertAuditToSupabase(full);
  }

  try {
    const existing = await readAuditLogs();
    const updated = [full, ...existing].slice(0, 200);
    await fs.mkdir(SERVER_DATA_DIR, { recursive: true });
    await fs.writeFile(AUDIT_FILE, JSON.stringify(updated, null, 2), "utf-8");
  } catch {
    // Ignore readonly serverless fs
  }

  return full;
}

export async function readPmRecords(): Promise<PmServiceRecord[]> {
  if (isSupabaseConfigured()) {
    const cloud = await fetchPmFromSupabase();
    if (cloud !== null) {
      return cloud.length > 0 ? cloud : DEFAULT_PM_RECORDS;
    }
  }
  try {
    const raw = await fs.readFile(PM_FILE, "utf-8");
    const parsed = JSON.parse(raw) as PmServiceRecord[];
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Not created yet
  }
  return DEFAULT_PM_RECORDS;
}

export async function writePmRecordsLocal(
  records: PmServiceRecord[]
): Promise<void> {
  try {
    await fs.mkdir(SERVER_DATA_DIR, { recursive: true });
    await fs.writeFile(PM_FILE, JSON.stringify(records, null, 2), "utf-8");
  } catch {
    // Ignore readonly serverless fs
  }
}
