import * as XLSX from "xlsx";
import {
  DEFAULT_EQUIPMENT_CHECKS,
  EQUIPMENT_ITEMS,
  GENSET_UNITS,
  calculateAmpAvg,
  calculateAmpUnbalancePct,
  calculateLoadPct,
  calculateVoltAvg,
  detectShiftFromTime,
  estimateFuelBurnLph,
  evaluateAnomalies,
  getEffectiveKw,
} from "@/lib/gensetSpecs";
import {
  GensetFormState,
  GensetId,
  GensetLogRecord,
  MonthlyAnalytics,
} from "@/types/genset";

const CSV_HEADERS = [
  "ID",
  "Tanggal",
  "Jam",
  "Shift",
  "Unit",
  "Pemilik",
  "Mode",
  "Operator",
  "Volt_RS",
  "Volt_ST",
  "Volt_TR",
  "Volt_RN",
  "Amp_R",
  "Amp_S",
  "Amp_T",
  "Amp_N",
  "Beban_kW",
  "Freq_Hz",
  "PF",
  "PF_Type",
  "Oil_kPa",
  "Temp_C",
  "RPM",
  "Batt_VDC",
  "Hour_Meter",
  "BBM_Pct",
  "Refill_Liter",
  "Downtime_Min",
  "Equipment_OK",
  "Temuan_Anomali",
  "Status_Temuan",
  "Catatan",
];

function recordToRow(r: GensetLogRecord): (string | number)[] {
  const spec = GENSET_UNITS[r.unitId];
  const eqOkCount = EQUIPMENT_ITEMS.filter((i) => r.equipment[i.key]).length;
  return [
    r.id,
    r.date,
    r.time,
    r.shift || detectShiftFromTime(r.time),
    r.unitId,
    spec.owner,
    r.mode,
    r.operator || "-",
    r.voltR,
    r.voltS,
    r.voltT,
    r.voltN,
    r.ampR,
    r.ampS,
    r.ampT,
    r.ampN,
    r.kw,
    r.freq,
    r.pf,
    r.pfType,
    r.oilPressure,
    r.temp,
    r.rpm,
    r.batteryVdc !== null ? r.batteryVdc : "-",
    r.hourMeter,
    r.fuelLevelPct ?? 75,
    r.fuelRefillLiters ?? 0,
    r.downtimeMinutes ?? 0,
    `${eqOkCount}/6`,
    r.anomalies.join("; "),
    r.anomalies.length === 0
      ? "Normal"
      : r.findingResolved
        ? "Resolved"
        : "Open",
    r.notes || "",
  ];
}

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function recordsToCsv(records: GensetLogRecord[]): string {
  const lines = [
    CSV_HEADERS.map(escapeCsvCell).join(","),
    ...records.map((r) => recordToRow(r).map(escapeCsvCell).join(",")),
  ];
  return lines.join("\r\n");
}

export function recordsToTsv(records: GensetLogRecord[]): string {
  const clean = (v: string | number) => String(v).replace(/[\t\r\n]+/g, " ");
  const lines = [
    CSV_HEADERS.map(clean).join("\t"),
    ...records.map((r) => recordToRow(r).map(clean).join("\t")),
  ];
  return lines.join("\n");
}

export function exportLogsToExcel(
  records: GensetLogRecord[],
  analytics: MonthlyAnalytics,
  filename: string
) {
  const wb = XLSX.utils.book_new();

  const logRows = [CSV_HEADERS, ...records.map(recordToRow)];
  const wsLogs = XLSX.utils.aoa_to_sheet(logRows);
  XLSX.utils.book_append_sheet(wb, wsLogs, "Log_Monitoring");

  const summaryRows = [
    [
      "Unit",
      "Kapasitas (kVA)",
      "Pemilik",
      "Mode Operasi",
      "Sampel",
      "Running Hours (Jam)",
      "Avg Beban (kW)",
      "Peak Beban (kW)",
      "Load Factor (%)",
      "Avg Temp (C)",
      "Avg Oil (kPa)",
      "Avg BBM (%)",
      "Total Refill (L)",
      "Downtime (Menit)",
      "Availability (%)",
      "Sisa Jam PM",
      "Total Temuan",
      "Open Temuan",
    ],
    ...analytics.unitStats.map((u) => [
      u.name,
      u.kva,
      u.owner,
      u.mode,
      u.sampleCount,
      u.runningHours,
      u.avgKw,
      u.peakKw,
      u.avgLoadPct,
      u.avgTemp,
      u.avgOil,
      u.avgFuelPct,
      u.totalRefillLiters,
      u.totalDowntimeMinutes,
      u.availabilityPct,
      u.pmStatus.hoursRemaining,
      u.findingsCount,
      u.openFindingsCount,
    ]),
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, "Ringkasan_Unit");

  XLSX.writeFile(wb, filename);
}

function parseUnitId(raw: unknown): GensetId | null {
  const s = String(raw ?? "")
    .trim()
    .toUpperCase();
  if (s === "GS-1" || s === "GS1" || s.includes("GENSET 1") || s === "1") {
    return "GS-1";
  }
  if (s === "GS-2" || s === "GS2" || s.includes("GENSET 2") || s === "2") {
    return "GS-2";
  }
  if (s === "GS-3" || s === "GS3" || s.includes("GENSET 3") || s === "3") {
    return "GS-3";
  }
  return null;
}

function numOr(val: unknown, fallback: number): number {
  const n = Number(String(val ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
}

export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer
): GensetLogRecord[] {
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName =
    workbook.SheetNames.find((n) => /log|monitor|data/i.test(n)) ??
    workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
  });

  const result: GensetLogRecord[] = [];
  for (const row of rows) {
    const get = (...keys: string[]) => {
      for (const k of keys) {
        const matched = Object.keys(row).find(
          (rk) => rk.toLowerCase().replace(/[^a-z0-9]/g, "") === k
        );
        if (matched && row[matched] !== "") return row[matched];
      }
      return undefined;
    };

    const unitId = parseUnitId(get("unit", "unitid", "genset"));
    if (!unitId) continue;

    const rawDate = String(get("tanggal", "date") ?? "").trim();
    const date = /^\d{4}-\d{2}-\d{2}/.test(rawDate)
      ? rawDate.slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    const rawTime = String(get("jam", "time") ?? "08:00").trim();
    const time = /^\d{1,2}:\d{2}/.test(rawTime)
      ? rawTime.padStart(5, "0").slice(0, 5)
      : "08:00";

    const spec = GENSET_UNITS[unitId];
    const voltR = numOr(get("voltrs", "voltr", "vr"), 400);
    const voltS = numOr(get("voltst", "volts", "vs"), 400);
    const voltT = numOr(get("volttr", "voltt", "vt"), 400);
    const voltN = numOr(get("voltrn", "voltn", "vn"), 231);
    const ampR = numOr(get("ampr", "ar"), 400);
    const ampS = numOr(get("amps", "as"), 400);
    const ampT = numOr(get("ampt", "at"), 400);
    const ampN = numOr(get("ampn", "an"), 12);
    const pf = Math.min(1, Math.max(0.5, numOr(get("pf", "powerfactor"), 0.85)));
    const kw = getEffectiveKw(
      unitId,
      voltR,
      voltS,
      voltT,
      ampR,
      ampS,
      ampT,
      pf,
      numOr(get("bebankw", "kw", "beban"), 250)
    );
    const freq = numOr(get("freqhz", "freq", "frequency"), 50);
    const oilPressure = numOr(get("oilkpa", "oil", "oilpressure"), 380);
    const temp = numOr(get("tempc", "temp", "temperature"), 82);
    const rpm = numOr(get("rpm"), 1500);
    const batteryVdc = spec.hasBatteryVdc
      ? numOr(get("battvdc", "batt", "battery", "batteryvdc"), 26.4)
      : null;
    const hourMeter = numOr(get("hourmeter", "hm"), spec.defaultHm);
    const fuelLevelPct = Math.min(
      100,
      Math.max(0, numOr(get("bbmpct", "fuel", "fuellevelpct"), 75))
    );
    const fuelRefillLiters = Math.max(
      0,
      numOr(get("refillliter", "refill", "fuelrefillliters"), 0)
    );
    const downtimeMinutes = Math.max(
      0,
      Math.round(numOr(get("downtimemin", "downtime", "downtimeminutes"), 0))
    );
    const notes = String(get("catatan", "notes") ?? "").trim();
    const operator = String(get("operator", "teknisi") ?? "").trim();
    const statusRaw = String(get("statustemuan", "status") ?? "").toLowerCase();
    const equipment = { ...DEFAULT_EQUIPMENT_CHECKS };

    const anomalies = evaluateAnomalies({
      unitId,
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
      equipment,
    });

    result.push({
      id: `imp-${Date.now()}-${result.length}`,
      date,
      time,
      shift: detectShiftFromTime(time),
      unitId,
      mode: spec.mode,
      operator,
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
      pfType:
        String(get("pftype") ?? "").toLowerCase() === "ld" ? "Ld" : "Lg",
      oilPressure,
      temp,
      rpm,
      batteryVdc,
      hourMeter,
      fuelLevelPct,
      fuelRefillLiters,
      downtimeMinutes,
      equipment,
      notes,
      photoDataUrl: null,
      anomalies,
      findingResolved:
        statusRaw.includes("resolved") || statusRaw.includes("selesai"),
    });
  }

  return result;
}

export function formatWhatsAppShiftReport(
  form: GensetFormState,
  effectiveKw: number,
  anomalies: string[]
): string {
  const spec = GENSET_UNITS[form.unitId];
  const avgV = calculateVoltAvg(form.voltR, form.voltS, form.voltT);
  const avgI = calculateAmpAvg(form.ampR, form.ampS, form.ampT);
  const unbal = calculateAmpUnbalancePct(form.ampR, form.ampS, form.ampT);
  const loadPct = calculateLoadPct(effectiveKw, form.unitId);
  const estBurn = estimateFuelBurnLph(effectiveKw);
  const eqOk = EQUIPMENT_ITEMS.filter((i) => form.equipment[i.key]).length;

  const lines = [
    `*LAPORAN MONITORING GENSET — PT ADARO JASA TIRTA*`,
    `Tanggal/Jam : ${form.date} ${form.time} WITA (${form.shift})`,
    `Unit : *${spec.name} (${spec.kva} kVA — ${spec.owner})*`,
    `Sistem Operasi : ${spec.mode} (${spec.modeTitle})`,
    `Operator : ${form.operator.trim() || "-"}`,
    ``,
    `*1. PARAMETER GENERATOR*`,
    `• Volt RSTN : ${form.voltR} / ${form.voltS} / ${form.voltT} / ${form.voltN} V (Avg ${avgV} V)`,
    `• Ampere RSTN : ${form.ampR} / ${form.ampS} / ${form.ampT} / ${form.ampN} A (Avg ${avgI} A, Unbal ${unbal}%)`,
    `• Beban Aktif : *${effectiveKw.toFixed(1)} kW* (${loadPct}% Cap${spec.kwMode === "formula" ? " • Auto 3-Phase" : ""})`,
    `• Frequency / PF : ${form.freq.toFixed(2)} Hz | ${form.pf.toFixed(2)} ${form.pfType}`,
    ``,
    `*2. PARAMETER ENGINE & BBM*`,
    `• Oil Pressure : ${form.oilPressure} kPa`,
    `• Temperature : ${form.temp} °C`,
    `• Engine Speed : ${form.rpm} RPM`,
    ...(spec.hasBatteryVdc
      ? [`• Battery Voltage : ${form.batteryVdc.toFixed(1)} VDC`]
      : []),
    `• Hour Meter : *${form.hourMeter.toFixed(1)} Jam*`,
    `• Level BBM : ${form.fuelLevelPct}% (Est. ~${estBurn} L/jam${form.fuelRefillLiters > 0 ? ` • Refill +${form.fuelRefillLiters} L` : ""})`,
    ...(form.downtimeMinutes > 0
      ? [`• Downtime : ${form.downtimeMinutes} menit`]
      : []),
    ``,
    `*3. PENGECEKAN EQUIPMENT*`,
    `• Kesehatan Fisik : ${eqOk}/6 Normal`,
    `• Status : ${anomalies.length === 0 ? "✅ AMAN / NORMAL" : `⚠️ ${anomalies.length} TEMUAN / ANOMALI`}`,
    ...(anomalies.length > 0 ? anomalies.map((a) => `  - ${a}`) : []),
    ...(form.notes.trim() ? [`• Catatan : ${form.notes.trim()}`] : []),
  ];

  return lines.join("\n");
}

export function formatWhatsAppMonthlyReport(
  monthLabel: string,
  analytics: MonthlyAnalytics
): string {
  const lines = [
    `*RINGKASAN BULANAN OPERASIONAL GENSET*`,
    `PT Adaro Jasa Tirta & Diamond Hire`,
    `Periode : *${monthLabel}*`,
    ``,
    `*KPI RINGKAS*`,
    `• Total Log Pencatatan : ${analytics.totalRecords} record`,
    `• Akumulasi Running Hours : ${analytics.totalRunningHours.toFixed(1)} Jam`,
    `• Rata-rata / Puncak Beban : ${analytics.avgKw.toFixed(1)} kW / ${analytics.peakKw.toFixed(1)} kW (${analytics.avgLoadFactor.toFixed(1)}% LF)`,
    `• Availability SLA : *${analytics.overallAvailabilityPct.toFixed(2)}%* (Downtime ${analytics.totalDowntimeMinutes} mnt)`,
    `• BBM : Avg Tangki ${analytics.avgFuelPct}% | Total Refill ${analytics.totalRefillLiters} L`,
    `• Temuan / Anomali : ${analytics.totalFindings} (${analytics.openFindings} Open, ${analytics.resolvedFindings} Resolved)`,
    ``,
    `*PERFORMA & STATUS PM PER UNIT*`,
    ...analytics.unitStats.map(
      (u) =>
        `• ${u.name} (${u.kva} kVA, ${u.mode}): ${u.runningHours} jam | Avg ${u.avgKw} kW | SLA ${u.availabilityPct}% | ${u.pmStatus.nextPmTier}: ${u.pmStatus.hoursRemaining > 0 ? `sisa ${u.pmStatus.hoursRemaining} jam` : "OVERDUE!"}`
    ),
  ];
  return lines.join("\n");
}
