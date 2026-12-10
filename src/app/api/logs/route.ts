import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { DEFAULT_GENSET_LOGS } from "@/data/starterLogs";
import {
  DEFAULT_EQUIPMENT_CHECKS,
  GENSET_UNITS,
  SHIFT_OPTIONS,
  detectShiftFromTime,
  evaluateAnomalies,
  getEffectiveKw,
} from "@/lib/gensetSpecs";
import { getSupervisorSessionFromRequest } from "@/lib/serverAuth";
import { SERVER_DATA_DIR, appendAuditLog } from "@/lib/serverStore";
import {
  deleteLogFromSupabase,
  fetchLogsFromSupabase,
  isSupabaseConfigured,
  replaceAllLogsInSupabase,
  upsertLogToSupabase,
} from "@/lib/supabaseRest";
import { GensetId, GensetLogRecord, ShiftName } from "@/types/genset";

const DB_FILE = path.join(SERVER_DATA_DIR, "genset-logs.json");

function isGensetId(val: unknown): val is GensetId {
  return val === "GS-1" || val === "GS-2" || val === "GS-3";
}

function toNum(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeRecord(item: unknown): GensetLogRecord | null {
  if (!item || typeof item !== "object") return null;
  const r = item as Record<string, unknown>;
  if (!isGensetId(r.unitId) || typeof r.date !== "string") return null;

  const spec = GENSET_UNITS[r.unitId];
  const time =
    typeof r.time === "string" && r.time.length >= 4
      ? r.time.slice(0, 5)
      : "08:00";
  const shift: ShiftName = SHIFT_OPTIONS.includes(r.shift as ShiftName)
    ? (r.shift as ShiftName)
    : detectShiftFromTime(time);

  const voltR = toNum(r.voltR, 400);
  const voltS = toNum(r.voltS, 400);
  const voltT = toNum(r.voltT, 400);
  const voltN = toNum(r.voltN, 231);
  const ampR = toNum(r.ampR, 0);
  const ampS = toNum(r.ampS, 0);
  const ampT = toNum(r.ampT, 0);
  const ampN = toNum(r.ampN, 0);
  const pf = Math.min(1, Math.max(0.5, toNum(r.pf, 0.85)));
  const kw = getEffectiveKw(
    r.unitId,
    voltR,
    voltS,
    voltT,
    ampR,
    ampS,
    ampT,
    pf,
    toNum(r.kw, 0)
  );
  const freq = toNum(r.freq, 50);
  const oilPressure = toNum(r.oilPressure, 380);
  const temp = toNum(r.temp, 80);
  const rpm = toNum(r.rpm, 1500);
  const batteryVdc = spec.hasBatteryVdc ? toNum(r.batteryVdc, 26.4) : null;
  const hourMeter = toNum(r.hourMeter, spec.defaultHm);
  const fuelLevelPct = Math.min(100, Math.max(0, toNum(r.fuelLevelPct, 75)));
  const fuelRefillLiters = Math.max(0, toNum(r.fuelRefillLiters, 0));
  const downtimeMinutes = Math.max(0, Math.round(toNum(r.downtimeMinutes, 0)));

  const rawEq =
    r.equipment && typeof r.equipment === "object"
      ? (r.equipment as Record<string, unknown>)
      : {};
  const equipment = {
    vanbelt: rawEq.vanbelt !== false,
    engineLeak: rawEq.engineLeak !== false,
    radiatorLeak: rawEq.radiatorLeak !== false,
    radiatorLevel: rawEq.radiatorLevel !== false,
    batteryWater: rawEq.batteryWater !== false,
    filterLeak: rawEq.filterLeak !== false,
  };

  const storedAnomalies = Array.isArray(r.anomalies)
    ? r.anomalies.filter((a): a is string => typeof a === "string")
    : null;
  const anomalies =
    storedAnomalies ??
    evaluateAnomalies({
      unitId: r.unitId,
      voltR,
      voltS,
      voltT,
      ampR,
      ampS,
      ampT,
      kw,
      freq,
      oilPressure,
      temp,
      rpm,
      batteryVdc,
      fuelLevelPct,
      downtimeMinutes,
      equipment: { ...DEFAULT_EQUIPMENT_CHECKS, ...equipment },
    });

  const photoDataUrl =
    typeof r.photoDataUrl === "string" &&
    r.photoDataUrl.startsWith("data:image/") &&
    r.photoDataUrl.length < 400_000
      ? r.photoDataUrl
      : null;

  return {
    id:
      typeof r.id === "string" && r.id.trim().length > 0
        ? r.id
        : `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: r.date.slice(0, 10),
    time,
    shift,
    unitId: r.unitId,
    mode: spec.mode,
    operator: typeof r.operator === "string" ? r.operator.trim() : "",
    voltR,
    voltS,
    voltT,
    voltN,
    ampR,
    ampS,
    ampT,
    ampN,
    kw,
    freq,
    pf,
    pfType: r.pfType === "Ld" ? "Ld" : "Lg",
    oilPressure,
    temp,
    rpm,
    batteryVdc,
    hourMeter,
    fuelLevelPct,
    fuelRefillLiters,
    downtimeMinutes,
    equipment,
    notes: typeof r.notes === "string" ? r.notes : "",
    photoDataUrl,
    anomalies,
    findingResolved: Boolean(r.findingResolved),
    resolutionNote:
      typeof r.resolutionNote === "string" ? r.resolutionNote : undefined,
  };
}

async function readLocalRecords(): Promise<{
  records: GensetLogRecord[];
  source: "server" | "default";
}> {
  try {
    const raw = await fs.readFile(DB_FILE, "utf-8");
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      const normalized = parsed
        .map(normalizeRecord)
        .filter((x): x is GensetLogRecord => x !== null);
      return { records: normalized, source: "server" };
    }
  } catch {
    // Store not created yet -> serve starter dataset
  }
  return { records: DEFAULT_GENSET_LOGS, source: "default" };
}

async function writeLocalRecords(records: GensetLogRecord[]): Promise<boolean> {
  try {
    await fs.mkdir(SERVER_DATA_DIR, { recursive: true });
    await fs.writeFile(DB_FILE, JSON.stringify(records, null, 2), "utf-8");
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  if (isSupabaseConfigured()) {
    const cloud = await fetchLogsFromSupabase();
    if (cloud !== null) {
      return NextResponse.json({
        records: cloud.length > 0 ? cloud : DEFAULT_GENSET_LOGS,
        source: cloud.length > 0 ? "supabase" : "default",
        supabaseEnabled: true,
      });
    }
  }

  const local = await readLocalRecords();
  return NextResponse.json({
    ...local,
    supabaseEnabled: isSupabaseConfigured(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "upsert" | "delete" | "replace" | "clear" | "reset";
      record?: unknown;
      records?: unknown[];
      id?: string;
    };

    const session = getSupervisorSessionFromRequest(req);
    const useCloud = isSupabaseConfigured();

    // Server-side guard for privileged operations
    if (
      body.action === "delete" ||
      body.action === "clear" ||
      body.action === "reset"
    ) {
      if (!session) {
        return NextResponse.json(
          { error: "Akses ditolak. Diperlukan sesi Supervisor." },
          { status: 401 }
        );
      }
    }

    if (body.action === "reset") {
      if (useCloud) await replaceAllLogsInSupabase(DEFAULT_GENSET_LOGS);
      await writeLocalRecords(DEFAULT_GENSET_LOGS);
      await appendAuditLog({
        actor: session!.actorName,
        role: "supervisor",
        action: "RESET_LOGS",
        summary: `${session!.actorName} mereset database ke 12 record starter.`,
      });
      return NextResponse.json({
        records: DEFAULT_GENSET_LOGS,
        source: useCloud ? "supabase" : "default",
        supabaseEnabled: useCloud,
      });
    }

    if (body.action === "clear") {
      if (useCloud) await replaceAllLogsInSupabase([]);
      const persisted = await writeLocalRecords([]);
      await appendAuditLog({
        actor: session!.actorName,
        role: "supervisor",
        action: "CLEAR_LOGS",
        summary: `${session!.actorName} mengosongkan seluruh log monitoring.`,
      });
      return NextResponse.json({
        records: [],
        source: useCloud
          ? "supabase"
          : persisted && process.env.VERCEL !== "1"
            ? "server"
            : "local",
        supabaseEnabled: useCloud,
      });
    }

    const baseRecords = useCloud
      ? ((await fetchLogsFromSupabase()) ?? (await readLocalRecords()).records)
      : (await readLocalRecords()).records;

    let nextRecords = [...baseRecords];

    if (body.action === "delete" && typeof body.id === "string") {
      const target = nextRecords.find((r) => r.id === body.id);
      nextRecords = nextRecords.filter((r) => r.id !== body.id);
      if (useCloud) await deleteLogFromSupabase(body.id);
      await appendAuditLog({
        actor: session!.actorName,
        role: "supervisor",
        action: "DELETE_LOG",
        unitId: target?.unitId,
        summary: target
          ? `Menghapus log ${GENSET_UNITS[target.unitId].name} (${target.date} ${target.time}, ${target.kw} kW).`
          : `Menghapus log ${body.id}.`,
      });
    } else if (body.action === "upsert" && body.record) {
      const normalized = normalizeRecord(body.record);
      if (!normalized) {
        return NextResponse.json(
          { error: "Format record monitoring tidak valid." },
          { status: 400 }
        );
      }
      const idx = nextRecords.findIndex((r) => r.id === normalized.id);
      if (idx >= 0) {
        // Updating existing record requires Supervisor session
        if (!session) {
          return NextResponse.json(
            {
              error:
                "Akses ditolak. Mengubah record atau status temuan memerlukan sesi Supervisor.",
            },
            { status: 401 }
          );
        }
        const prev = nextRecords[idx];
        nextRecords[idx] = normalized;
        if (prev.findingResolved !== normalized.findingResolved) {
          await appendAuditLog({
            actor: session.actorName,
            role: "supervisor",
            action: normalized.findingResolved
              ? "RESOLVE_FINDING"
              : "REOPEN_FINDING",
            unitId: normalized.unitId,
            summary: `${normalized.findingResolved ? "Menutup" : "Membuka kembali"} temuan ${GENSET_UNITS[normalized.unitId].name} (${normalized.date} ${normalized.time}).`,
          });
        } else {
          await appendAuditLog({
            actor: session.actorName,
            role: "supervisor",
            action: "UPDATE_LOG",
            unitId: normalized.unitId,
            summary: `Mengedit log ${GENSET_UNITS[normalized.unitId].name} (${normalized.date} ${normalized.time}, ${normalized.kw} kW).`,
          });
        }
      } else {
        // Creating a new log is allowed for both Operator & Supervisor
        nextRecords.push(normalized);
        await appendAuditLog({
          actor: session?.actorName || normalized.operator || "Operator",
          role: session ? "supervisor" : "operator",
          action: "CREATE_LOG",
          unitId: normalized.unitId,
          summary: `Input log baru ${GENSET_UNITS[normalized.unitId].name} (${normalized.kw} kW, HM ${normalized.hourMeter} j${normalized.anomalies.length > 0 ? `, ${normalized.anomalies.length} temuan` : ""}).`,
        });
      }
      if (useCloud) await upsertLogToSupabase(normalized);
    } else if (body.action === "replace" && Array.isArray(body.records)) {
      nextRecords = body.records
        .map(normalizeRecord)
        .filter((x): x is GensetLogRecord => x !== null);
      if (useCloud) await replaceAllLogsInSupabase(nextRecords);
      await appendAuditLog({
        actor: session?.actorName || "Operator",
        role: session ? "supervisor" : "operator",
        action: "CREATE_LOG",
        summary: `Sinkronisasi/impor ${nextRecords.length} log monitoring.`,
      });
    } else {
      return NextResponse.json(
        { error: "Action tidak dikenali." },
        { status: 400 }
      );
    }

    const persisted = await writeLocalRecords(nextRecords);
    return NextResponse.json({
      records: nextRecords,
      source: useCloud
        ? "supabase"
        : persisted && process.env.VERCEL !== "1"
          ? "server"
          : "local",
      supabaseEnabled: useCloud,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal menyimpan log genset.",
      },
      { status: 500 }
    );
  }
}
