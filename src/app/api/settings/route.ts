import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import {
  DEFAULT_PLANT_SETTINGS,
  DEFAULT_UNIT_THRESHOLDS,
} from "@/lib/gensetSpecs";
import {
  fetchSettingsFromSupabase,
  isSupabaseConfigured,
  saveSettingsToSupabase,
} from "@/lib/supabaseRest";
import { PlantSettings } from "@/types/genset";

const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "genset-ajt-data")
    : path.join(process.cwd(), "data");
const SETTINGS_FILE = path.join(DATA_DIR, "plant-settings.json");

function mergeSettings(raw: Partial<PlantSettings> | null): PlantSettings {
  if (!raw) return DEFAULT_PLANT_SETTINGS;
  return {
    supervisorPin:
      typeof raw.supervisorPin === "string" && raw.supervisorPin.trim().length >= 4
        ? raw.supervisorPin.trim()
        : DEFAULT_PLANT_SETTINGS.supervisorPin,
    telegramBotToken:
      typeof raw.telegramBotToken === "string" ? raw.telegramBotToken.trim() : "",
    telegramChatId:
      typeof raw.telegramChatId === "string" ? raw.telegramChatId.trim() : "",
    autoAlertCritical: Boolean(raw.autoAlertCritical),
    thresholds: {
      "GS-1": { ...DEFAULT_UNIT_THRESHOLDS["GS-1"], ...(raw.thresholds?.["GS-1"] ?? {}) },
      "GS-2": { ...DEFAULT_UNIT_THRESHOLDS["GS-2"], ...(raw.thresholds?.["GS-2"] ?? {}) },
      "GS-3": { ...DEFAULT_UNIT_THRESHOLDS["GS-3"], ...(raw.thresholds?.["GS-3"] ?? {}) },
    },
  };
}

export async function GET() {
  if (isSupabaseConfigured()) {
    const cloud = await fetchSettingsFromSupabase();
    if (cloud) {
      return NextResponse.json({
        settings: mergeSettings(cloud),
        source: "supabase",
      });
    }
  }

  try {
    const raw = await fs.readFile(SETTINGS_FILE, "utf-8");
    return NextResponse.json({
      settings: mergeSettings(JSON.parse(raw) as Partial<PlantSettings>),
      source: "server",
    });
  } catch {
    return NextResponse.json({
      settings: DEFAULT_PLANT_SETTINGS,
      source: "default",
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { settings?: Partial<PlantSettings> };
    const merged = mergeSettings(body.settings ?? null);

    if (isSupabaseConfigured()) {
      await saveSettingsToSupabase(merged);
    }

    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(SETTINGS_FILE, JSON.stringify(merged, null, 2), "utf-8");
    } catch {
      // Ignore readonly fs on serverless
    }

    return NextResponse.json({
      settings: merged,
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
