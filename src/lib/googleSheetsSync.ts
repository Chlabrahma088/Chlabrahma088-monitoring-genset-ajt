import { GensetLogRecord } from "@/types/genset";

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `/**
 * Google Apps Script — Sinkronisasi Monitoring Genset PT Adaro Jasa Tirta
 * 1. Buka https://script.google.com -> Proyek Baru
 * 2. Tempel kode ini ke Code.gs
 * 3. Klik Deploy -> New Deployment -> Web App -> Execute as: Me -> Access: Anyone
 * 4. Salin URL /exec lalu tempel di menu Sync Sheets pada aplikasi.
 */

const SHEET_NAME = "Logs";

function getSheet_() {
  const props = PropertiesService.getScriptProperties();
  let ssId = props.getProperty("GENSET_SS_ID");
  let ss;
  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
    } catch (e) {
      ss = null;
    }
  }
  if (!ss) {
    ss = SpreadsheetApp.create("Database_Monitoring_Genset_AJT");
    props.setProperty("GENSET_SS_ID", ss.getId());
  }
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(["ID", "Date", "Time", "Unit", "Mode", "Operator", "kW", "Freq", "Oil_kPa", "Temp_C", "RPM", "HM", "PayloadJSON"]);
  }
  return sheet;
}

function doGet(e) {
  const sheet = getSheet_();
  const values = sheet.getDataRange().getValues();
  const records = [];
  for (let i = 1; i < values.length; i++) {
    const raw = values[i][12];
    if (raw) {
      try { records.push(JSON.parse(raw)); } catch (err) {}
    }
  }
  const out = JSON.stringify({ ok: true, records: records, sheetUrl: sheet.getParent().getUrl() });
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const body = JSON.parse(e.postData.contents || "{}");
  const sheet = getSheet_();
  const records = Array.isArray(body.records) ? body.records : [];
  sheet.clearContents();
  sheet.appendRow(["ID", "Date", "Time", "Unit", "Mode", "Operator", "kW", "Freq", "Oil_kPa", "Temp_C", "RPM", "HM", "PayloadJSON"]);
  records.forEach(function(r) {
    sheet.appendRow([r.id, r.date, r.time, r.unitId, r.mode, r.operator, r.kw, r.freq, r.oilPressure, r.temp, r.rpm, r.hourMeter, JSON.stringify(r)]);
  });
  const out = JSON.stringify({ ok: true, count: records.length, sheetUrl: sheet.getParent().getUrl() });
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}
`;

export async function testAndPullFromAppsScript(
  url: string
): Promise<{ ok: boolean; records?: GensetLogRecord[]; sheetUrl?: string; error?: string }> {
  try {
    const res = await fetch(url, { method: "GET", redirect: "follow" });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      records?: GensetLogRecord[];
      sheetUrl?: string;
    };
    return {
      ok: Boolean(data.ok),
      records: Array.isArray(data.records) ? data.records : [],
      sheetUrl: data.sheetUrl,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal terhubung ke Google Apps Script.",
    };
  }
}

export async function pushLogsToAppsScript(
  url: string,
  records: GensetLogRecord[]
): Promise<{ ok: boolean; sheetUrl?: string; error?: string }> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "replaceAll", records }),
      redirect: "follow",
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const data = (await res.json()) as { ok?: boolean; sheetUrl?: string };
    return { ok: Boolean(data.ok), sheetUrl: data.sheetUrl };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Gagal mendorong data ke Sheets.",
    };
  }
}
