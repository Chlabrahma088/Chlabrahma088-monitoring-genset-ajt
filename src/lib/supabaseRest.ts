import { GensetLogRecord, PlantSettings } from "@/types/genset";

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

function makeHeaders(key: string): Record<string, string> {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

export async function fetchLogsFromSupabase(): Promise<GensetLogRecord[] | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/genset_logs?select=payload&order=date.asc,time.asc`,
      { headers: makeHeaders(cfg.key), cache: "no-store" }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as { payload?: GensetLogRecord }[];
    return rows
      .map((r) => r.payload)
      .filter((x): x is GensetLogRecord => Boolean(x));
  } catch {
    return null;
  }
}

export async function upsertLogToSupabase(
  record: GensetLogRecord
): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/genset_logs`, {
      method: "POST",
      headers: {
        ...makeHeaders(cfg.key),
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify({
        id: record.id,
        date: record.date,
        time: record.time,
        unit_id: record.unitId,
        payload: record,
        updated_at: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteLogFromSupabase(id: string): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/genset_logs?id=eq.${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: makeHeaders(cfg.key),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function replaceAllLogsInSupabase(
  records: GensetLogRecord[]
): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;
  try {
    const delRes = await fetch(`${cfg.url}/rest/v1/genset_logs?id=neq.__none__`, {
      method: "DELETE",
      headers: makeHeaders(cfg.key),
    });
    if (!delRes.ok) return false;
    if (records.length === 0) return true;

    const payload = records.map((r) => ({
      id: r.id,
      date: r.date,
      time: r.time,
      unit_id: r.unitId,
      payload: r,
      updated_at: new Date().toISOString(),
    }));
    const insRes = await fetch(`${cfg.url}/rest/v1/genset_logs`, {
      method: "POST",
      headers: {
        ...makeHeaders(cfg.key),
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify(payload),
    });
    return insRes.ok;
  } catch {
    return false;
  }
}

export async function fetchSettingsFromSupabase(): Promise<PlantSettings | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/plant_settings?id=eq.default&select=payload`,
      { headers: makeHeaders(cfg.key), cache: "no-store" }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as { payload?: PlantSettings }[];
    return rows[0]?.payload ?? null;
  } catch {
    return null;
  }
}

export async function saveSettingsToSupabase(
  settings: PlantSettings
): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/plant_settings`, {
      method: "POST",
      headers: {
        ...makeHeaders(cfg.key),
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify({
        id: "default",
        payload: settings,
        updated_at: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
