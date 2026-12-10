import { NextRequest, NextResponse } from "next/server";
import { GENSET_UNITS } from "@/lib/gensetSpecs";
import { getSupervisorSessionFromRequest } from "@/lib/serverAuth";
import {
  appendAuditLog,
  readPmRecords,
  readServerSettings,
  stripSecretSettings,
  writePmRecordsLocal,
  writeServerSettings,
} from "@/lib/serverStore";
import {
  deletePmFromSupabase,
  isSupabaseConfigured,
  upsertPmToSupabase,
} from "@/lib/supabaseRest";
import { GensetId, PmServiceRecord, PmServiceTier } from "@/types/genset";

const VALID_UNITS: GensetId[] = ["GS-1", "GS-2", "GS-3"];
const VALID_TIERS: PmServiceTier[] = [
  "PM 250",
  "PM 500",
  "PM 1000",
  "Corrective",
];

export async function GET() {
  const records = await readPmRecords();
  return NextResponse.json({ records });
}

export async function POST(req: NextRequest) {
  const session = getSupervisorSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      {
        error:
          "Akses ditolak. Masuk Mode Supervisor terlebih dahulu untuk mencatat/menghapus riwayat PM.",
      },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: "create" | "delete";
      id?: string;
      record?: Partial<PmServiceRecord>;
    };

    const current = await readPmRecords();

    if (body.action === "delete" && typeof body.id === "string") {
      const target = current.find((r) => r.id === body.id);
      const next = current.filter((r) => r.id !== body.id);
      if (isSupabaseConfigured()) await deletePmFromSupabase(body.id);
      await writePmRecordsLocal(next);
      await appendAuditLog({
        actor: session.actorName,
        role: "supervisor",
        action: "DELETE_PM",
        unitId: target?.unitId,
        summary: target
          ? `Menghapus catatan ${target.pmTier} ${GENSET_UNITS[target.unitId].name} (${target.date}).`
          : `Menghapus catatan PM (${body.id}).`,
      });
      return NextResponse.json({ records: next });
    }

    if (body.action === "create" && body.record) {
      const r = body.record;
      const unitId = VALID_UNITS.includes(r.unitId as GensetId)
        ? (r.unitId as GensetId)
        : "GS-1";
      const pmTier = VALID_TIERS.includes(r.pmTier as PmServiceTier)
        ? (r.pmTier as PmServiceTier)
        : "PM 250";
      const hourMeter = Number(r.hourMeter);
      if (!Number.isFinite(hourMeter) || hourMeter < 0) {
        return NextResponse.json(
          { error: "Hour Meter saat servis tidak valid." },
          { status: 400 }
        );
      }

      const newRecord: PmServiceRecord = {
        id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date:
          typeof r.date === "string" && r.date.length >= 10
            ? r.date.slice(0, 10)
            : new Date().toISOString().slice(0, 10),
        unitId,
        pmTier,
        hourMeter: Number(hourMeter.toFixed(1)),
        technician: (r.technician ?? "").trim() || "Tim Mekanik",
        vendorOrTeam:
          (r.vendorOrTeam ?? "").trim() ||
          (unitId === "GS-3"
            ? "Vendor Diamond Hire"
            : "Tim Mekanik PT Adaro Jasa Tirta"),
        partsReplaced: Array.isArray(r.partsReplaced)
          ? r.partsReplaced.filter((p): p is string => typeof p === "string")
          : [],
        oilLiters: Math.max(0, Number(r.oilLiters) || 0),
        notes: (r.notes ?? "").trim(),
        loggedBy: session.actorName,
        createdAt: new Date().toISOString(),
      };

      const next = [newRecord, ...current].sort((a, b) =>
        b.date.localeCompare(a.date)
      );
      if (isSupabaseConfigured()) await upsertPmToSupabase(newRecord);
      await writePmRecordsLocal(next);

      // Update unit lastServiceHm for scheduled PM tiers (PM 250/500/1000)
      let updatedPublicSettings = null;
      if (pmTier !== "Corrective") {
        const { settings } = await readServerSettings();
        const nextSettings = {
          ...settings,
          thresholds: {
            ...settings.thresholds,
            [unitId]: {
              ...settings.thresholds[unitId],
              lastServiceHm: newRecord.hourMeter,
            },
          },
        };
        await writeServerSettings(nextSettings);
        updatedPublicSettings = stripSecretSettings(nextSettings);
      }

      await appendAuditLog({
        actor: session.actorName,
        role: "supervisor",
        action: "RECORD_PM",
        unitId,
        summary: `Mencatat ${pmTier} ${GENSET_UNITS[unitId].name} pada HM ${newRecord.hourMeter} Jam (${newRecord.partsReplaced.length} part diganti • ${newRecord.vendorOrTeam}).`,
      });

      return NextResponse.json({
        records: next,
        record: newRecord,
        settings: updatedPublicSettings,
      });
    }

    return NextResponse.json(
      { error: "Action maintenance tidak valid." },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal menyimpan data PM.",
      },
      { status: 500 }
    );
  }
}
