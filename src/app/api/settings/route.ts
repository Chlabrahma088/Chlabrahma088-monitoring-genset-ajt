import { NextRequest, NextResponse } from "next/server";
import { getSupervisorSessionFromRequest } from "@/lib/serverAuth";
import {
  appendAuditLog,
  mergePlantSettings,
  readServerSettings,
  stripSecretSettings,
  writeServerSettings,
} from "@/lib/serverStore";
import { isSupabaseConfigured } from "@/lib/supabaseRest";
import { PlantSettings } from "@/types/genset";

export async function GET() {
  const { settings, source } = await readServerSettings();
  return NextResponse.json({
    settings: stripSecretSettings(settings),
    source,
  });
}

export async function POST(req: NextRequest) {
  const session = getSupervisorSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      {
        error:
          "Akses ditolak. Diperlukan sesi Supervisor untuk menyimpan pengaturan.",
      },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as { settings?: Partial<PlantSettings> };
    const { settings: existing } = await readServerSettings();
    const merged = mergePlantSettings(
      {
        ...body.settings,
        supervisorPin: existing.supervisorPin, // PIN changes go exclusively through /api/auth
      },
      existing.supervisorPin
    );

    await writeServerSettings(merged);
    await appendAuditLog({
      actor: session.actorName,
      role: "supervisor",
      action: "UPDATE_SETTINGS",
      summary: `${session.actorName} memperbarui pengaturan threshold alarm / interval PM / alert Telegram.`,
    });

    return NextResponse.json({
      settings: stripSecretSettings(merged),
      source: isSupabaseConfigured() ? "supabase" : "server",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal menyimpan pengaturan.",
      },
      { status: 500 }
    );
  }
}
