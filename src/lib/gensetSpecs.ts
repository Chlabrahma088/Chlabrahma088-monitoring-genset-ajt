import {
  DriftMetric,
  EquipmentCheckKey,
  EquipmentChecks,
  GensetFormState,
  GensetId,
  GensetLogRecord,
  GensetUnitSpec,
  MonthlyAnalytics,
  PlantSettings,
  PmStatus,
  ShiftName,
  StatusBadge,
  UnitSummaryStat,
  UnitThresholds,
} from "@/types/genset";

export const GENSET_UNITS: Record<GensetId, GensetUnitSpec> = {
  "GS-1": {
    id: "GS-1",
    name: "Genset 1",
    shortName: "GS-1",
    kva: 500,
    ratedKw: 400,
    owner: "Adaro Jasa Tirta",
    mode: "AUTO",
    modeTitle: "Auto Synchronize (Setiap 6 Jam)",
    modeSubtitle: "Termasuk Battery VDC & Input kW Langsung",
    hasBatteryVdc: true,
    kwMode: "direct",
    defaultHm: 1420.5,
    accentHex: "#0284c7",
  },
  "GS-2": {
    id: "GS-2",
    name: "Genset 2",
    shortName: "GS-2",
    kva: 500,
    ratedKw: 400,
    owner: "Adaro Jasa Tirta",
    mode: "AUTO",
    modeTitle: "Auto Synchronize (Setiap 6 Jam)",
    modeSubtitle: "Termasuk Battery VDC & Input kW Langsung",
    hasBatteryVdc: true,
    kwMode: "direct",
    defaultHm: 1388.0,
    accentHex: "#0d9488",
  },
  "GS-3": {
    id: "GS-3",
    name: "Genset 3",
    shortName: "GS-3",
    kva: 550,
    ratedKw: 440,
    owner: "Diamond Hire",
    mode: "MANUAL",
    modeTitle: "Manual Operation Nonstop",
    modeSubtitle: "Beban kW Dihitung Otomatis dari Rumus 3-Phase",
    hasBatteryVdc: false,
    kwMode: "formula",
    defaultHm: 2150.0,
    accentHex: "#d97706",
  },
};

export const GENSET_UNIT_LIST: GensetUnitSpec[] = [
  GENSET_UNITS["GS-1"],
  GENSET_UNITS["GS-2"],
  GENSET_UNITS["GS-3"],
];

export const DEFAULT_UNIT_THRESHOLDS: Record<GensetId, UnitThresholds> = {
  "GS-1": {
    oilWarnKpa: 250,
    oilCritKpa: 200,
    oilMaxKpa: 520,
    tempWarnC: 90,
    tempCritC: 95,
    voltMin: 380,
    voltMax: 420,
    freqMin: 49.0,
    freqMax: 51.0,
    rpmMin: 1470,
    rpmMax: 1530,
    battMinVdc: 24.0,
    battMaxVdc: 29.0,
    fuelLowPct: 25,
    pmIntervalHours: 250,
    lastServiceHm: 1200,
  },
  "GS-2": {
    oilWarnKpa: 250,
    oilCritKpa: 200,
    oilMaxKpa: 520,
    tempWarnC: 90,
    tempCritC: 95,
    voltMin: 380,
    voltMax: 420,
    freqMin: 49.0,
    freqMax: 51.0,
    rpmMin: 1470,
    rpmMax: 1530,
    battMinVdc: 24.0,
    battMaxVdc: 29.0,
    fuelLowPct: 25,
    pmIntervalHours: 250,
    lastServiceHm: 1250,
  },
  "GS-3": {
    oilWarnKpa: 250,
    oilCritKpa: 200,
    oilMaxKpa: 520,
    tempWarnC: 90,
    tempCritC: 95,
    voltMin: 380,
    voltMax: 420,
    freqMin: 49.0,
    freqMax: 51.0,
    rpmMin: 1470,
    rpmMax: 1530,
    battMinVdc: 24.0,
    battMaxVdc: 29.0,
    fuelLowPct: 25,
    pmIntervalHours: 250,
    lastServiceHm: 1920,
  },
};

export const DEFAULT_PLANT_SETTINGS: PlantSettings = {
  supervisorPin: "1234",
  thresholds: DEFAULT_UNIT_THRESHOLDS,
  telegramBotToken: "",
  telegramChatId: "",
  autoAlertCritical: false,
};

export const EQUIPMENT_ITEMS: { key: EquipmentCheckKey; label: string }[] = [
  { key: "vanbelt", label: "Kondisi Vanbelt" },
  { key: "engineLeak", label: "Kebocoran Engine" },
  { key: "radiatorLeak", label: "Kebocoran Radiator" },
  { key: "radiatorLevel", label: "Level Radiator" },
  { key: "batteryWater", label: "Level Air Aki" },
  { key: "filterLeak", label: "Kebocoran Filter" },
];

export const DEFAULT_EQUIPMENT_CHECKS: EquipmentChecks = {
  vanbelt: true,
  engineLeak: true,
  radiatorLeak: true,
  radiatorLevel: true,
  batteryWater: true,
  filterLeak: true,
};

export const SHIFT_OPTIONS: ShiftName[] = [
  "Shift 1 (Pagi)",
  "Shift 2 (Siang)",
  "Shift 3 (Malam)",
];

export function detectShiftFromTime(timeStr: string): ShiftName {
  const hour = Number(timeStr.split(":")[0]);
  if (!Number.isFinite(hour)) return "Shift 1 (Pagi)";
  if (hour >= 7 && hour < 15) return "Shift 1 (Pagi)";
  if (hour >= 15 && hour < 23) return "Shift 2 (Siang)";
  return "Shift 3 (Malam)";
}

export function calculateVoltAvg(
  voltR: number,
  voltS: number,
  voltT: number
): number {
  return Number(((voltR + voltS + voltT) / 3).toFixed(1));
}

export function calculateAmpAvg(
  ampR: number,
  ampS: number,
  ampT: number
): number {
  return Number(((ampR + ampS + ampT) / 3).toFixed(1));
}

export function calculateAmpUnbalancePct(
  ampR: number,
  ampS: number,
  ampT: number
): number {
  const avg = (ampR + ampS + ampT) / 3;
  if (avg <= 0) return 0;
  const maxDev = Math.max(
    Math.abs(ampR - avg),
    Math.abs(ampS - avg),
    Math.abs(ampT - avg)
  );
  return Number(((maxDev / avg) * 100).toFixed(1));
}

/**
 * Rumus konversi 3-phase ke kW sesuai flowchart PDF:
 * P(kW) = (sqrt(3) * V_LL_avg * I_avg * Cos Phi) / 1000
 */
export function calculateThreePhaseKw(
  voltAvg: number,
  ampAvg: number,
  pf: number
): number {
  const kw = (Math.sqrt(3) * voltAvg * ampAvg * pf) / 1000;
  return Number(Math.max(0, kw).toFixed(1));
}

export function calculateLoadPct(kw: number, unitId: GensetId): number {
  const rated = GENSET_UNITS[unitId].ratedKw;
  if (rated <= 0) return 0;
  return Number(((kw / rated) * 100).toFixed(1));
}

/**
 * Rule-of-thumb specific fuel consumption estimation for 500-550 kVA diesel gensets
 * (~0.24 - 0.27 L/kWh plus ~14 L/h no-load baseline)
 */
export function estimateFuelBurnLph(kw: number): number {
  if (kw <= 0) return 0;
  return Number((14 + kw * 0.235).toFixed(1));
}

export function getEffectiveKw(
  unitId: GensetId,
  voltR: number,
  voltS: number,
  voltT: number,
  ampR: number,
  ampS: number,
  ampT: number,
  pf: number,
  directKw: number
): number {
  if (GENSET_UNITS[unitId].kwMode === "formula") {
    return calculateThreePhaseKw(
      calculateVoltAvg(voltR, voltS, voltT),
      calculateAmpAvg(ampR, ampS, ampT),
      pf
    );
  }
  return Number(Math.max(0, directKw).toFixed(1));
}

export function getLastHourMeter(
  unitId: GensetId,
  logs: GensetLogRecord[]
): number {
  const unitLogs = logs.filter((l) => l.unitId === unitId);
  if (unitLogs.length === 0) return GENSET_UNITS[unitId].defaultHm;
  return Math.max(...unitLogs.map((l) => l.hourMeter));
}

export function computePmStatus(
  unitId: GensetId,
  currentHm: number,
  threshold: UnitThresholds
): PmStatus {
  const interval = Math.max(50, threshold.pmIntervalHours || 250);
  const lastService = threshold.lastServiceHm || 0;
  const nextServiceHm = Number((lastService + interval).toFixed(1));
  const hoursUsed = Number(Math.max(0, currentHm - lastService).toFixed(1));
  const hoursRemaining = Number((nextServiceHm - currentHm).toFixed(1));
  const progressPct = Number(
    Math.min(100, Math.max(0, (hoursUsed / interval) * 100)).toFixed(1)
  );

  const cycleIndex = Math.max(1, Math.round(nextServiceHm / interval));
  const nextPmTier: "PM 250" | "PM 500" | "PM 1000" =
    cycleIndex % 4 === 0
      ? "PM 1000"
      : cycleIndex % 2 === 0
        ? "PM 500"
        : "PM 250";

  const tone: PmStatus["tone"] =
    hoursRemaining <= 0
      ? "rose"
      : hoursRemaining <= 30
        ? "amber"
        : "emerald";

  return {
    unitId,
    currentHm,
    lastServiceHm: lastService,
    nextServiceHm,
    intervalHours: interval,
    hoursUsed,
    hoursRemaining,
    progressPct,
    nextPmTier,
    tone,
  };
}

export function createDefaultFormState(
  unitId: GensetId,
  logs: GensetLogRecord[],
  dateStr?: string,
  timeStr?: string
): GensetFormState {
  const now = new Date();
  const date =
    dateStr ??
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const time =
    timeStr ??
    `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const lastHm = getLastHourMeter(unitId, logs);

  const voltR = 400;
  const voltS = 401;
  const voltT = 399;
  const ampR = 420;
  const ampS = 425;
  const ampT = 415;
  const pf = 0.85;
  const kw =
    unitId === "GS-3"
      ? calculateThreePhaseKw(
          calculateVoltAvg(voltR, voltS, voltT),
          calculateAmpAvg(ampR, ampS, ampT),
          pf
        )
      : 250;

  return {
    date,
    time,
    shift: detectShiftFromTime(time),
    unitId,
    operator: "",
    voltR,
    voltS,
    voltT,
    voltN: 231,
    ampR,
    ampS,
    ampT,
    ampN: 12,
    kw,
    freq: 50.0,
    pf,
    pfType: "Lg",
    oilPressure: 380,
    temp: 81.5,
    rpm: 1500,
    batteryVdc: 26.4,
    hourMeter: Number((lastHm + 1).toFixed(1)),
    fuelLevelPct: 78,
    fuelRefillLiters: 0,
    downtimeMinutes: 0,
    equipment: { ...DEFAULT_EQUIPMENT_CHECKS },
    notes: "",
    photoDataUrl: null,
  };
}

export function getOilBadge(
  oilKpa: number,
  th: UnitThresholds = DEFAULT_UNIT_THRESHOLDS["GS-1"]
): StatusBadge {
  if (oilKpa < th.oilCritKpa) return { label: "Kritis Rendah", tone: "rose" };
  if (oilKpa < th.oilWarnKpa) return { label: "Waspada Rendah", tone: "amber" };
  if (oilKpa > th.oilMaxKpa) return { label: "Tekanan Tinggi", tone: "amber" };
  return { label: "Pressure OK", tone: "emerald" };
}

export function getTempBadge(
  tempC: number,
  th: UnitThresholds = DEFAULT_UNIT_THRESHOLDS["GS-1"]
): StatusBadge {
  if (tempC > th.tempCritC) return { label: "Overheat", tone: "rose" };
  if (tempC > th.tempWarnC) return { label: "Suhu Tinggi", tone: "amber" };
  if (tempC < 60) return { label: "Warming Up", tone: "sky" };
  return { label: "Thermal Safe", tone: "emerald" };
}

export function getFreqBadge(
  freqHz: number,
  th: UnitThresholds = DEFAULT_UNIT_THRESHOLDS["GS-1"]
): StatusBadge {
  if (freqHz < th.freqMin || freqHz > th.freqMax)
    return { label: "Tidak Stabil", tone: "rose" };
  if (freqHz < 49.5 || freqHz > 50.5)
    return { label: "Deviasi Ringan", tone: "amber" };
  return { label: "Nominal 50 Hz", tone: "emerald" };
}

export function getRpmBadge(
  rpm: number,
  th: UnitThresholds = DEFAULT_UNIT_THRESHOLDS["GS-1"]
): StatusBadge {
  if (rpm < th.rpmMin - 20 || rpm > th.rpmMax + 20)
    return { label: "Di Luar Batas", tone: "rose" };
  if (rpm < th.rpmMin || rpm > th.rpmMax)
    return { label: "Deviasi RPM", tone: "amber" };
  return { label: "Nominal 1500", tone: "emerald" };
}

export function getBattBadge(
  vdc: number,
  th: UnitThresholds = DEFAULT_UNIT_THRESHOLDS["GS-1"]
): StatusBadge {
  if (vdc < th.battMinVdc) return { label: "Aki Low", tone: "rose" };
  if (vdc > th.battMaxVdc) return { label: "Overcharge", tone: "amber" };
  if (vdc < th.battMinVdc + 1.0) return { label: "Perlu Cek", tone: "amber" };
  return { label: "Charging OK", tone: "emerald" };
}

export function getFuelBadge(
  fuelPct: number,
  th: UnitThresholds = DEFAULT_UNIT_THRESHOLDS["GS-1"]
): StatusBadge {
  if (fuelPct <= 15) return { label: "BBM Kritis", tone: "rose" };
  if (fuelPct <= th.fuelLowPct) return { label: "Segera Refuel", tone: "amber" };
  return { label: "BBM Aman", tone: "emerald" };
}

export function getVoltBadge(
  avgVolt: number,
  th: UnitThresholds = DEFAULT_UNIT_THRESHOLDS["GS-1"]
): StatusBadge {
  if (avgVolt < th.voltMin || avgVolt > th.voltMax)
    return { label: "Out of Range", tone: "rose" };
  if (avgVolt < th.voltMin + 8 || avgVolt > th.voltMax - 8)
    return { label: "Deviasi", tone: "amber" };
  return { label: "Stabil 400V", tone: "emerald" };
}

export function getLoadBadge(loadPct: number): StatusBadge {
  if (loadPct > 90) return { label: "Overload Risk", tone: "rose" };
  if (loadPct > 80) return { label: "Beban Tinggi", tone: "amber" };
  if (loadPct < 25) return { label: "Beban Ringan", tone: "sky" };
  return { label: "Optimal Load", tone: "emerald" };
}

export function evaluateAnomalies(
  params: {
    unitId: GensetId;
    voltR: number;
    voltS: number;
    voltT: number;
    ampR: number;
    ampS: number;
    ampT: number;
    kw: number;
    freq: number;
    oilPressure: number;
    temp: number;
    rpm: number;
    batteryVdc: number | null;
    fuelLevelPct?: number;
    downtimeMinutes?: number;
    equipment: EquipmentChecks;
  },
  customThreshold?: UnitThresholds
): string[] {
  const issues: string[] = [];
  const spec = GENSET_UNITS[params.unitId];
  const th = customThreshold ?? DEFAULT_UNIT_THRESHOLDS[params.unitId];

  for (const item of EQUIPMENT_ITEMS) {
    if (!params.equipment[item.key]) {
      issues.push(`Temuan Fisik: ${item.label}`);
    }
  }

  const avgV = calculateVoltAvg(params.voltR, params.voltS, params.voltT);
  if (avgV < th.voltMin || avgV > th.voltMax) {
    issues.push(`Tegangan rata-rata di luar batas (${avgV.toFixed(1)} V)`);
  }

  const unbal = calculateAmpUnbalancePct(
    params.ampR,
    params.ampS,
    params.ampT
  );
  if (unbal > 10) {
    issues.push(`Unbalance arus antar fasa tinggi (${unbal.toFixed(1)}%)`);
  }

  const loadPct = calculateLoadPct(params.kw, params.unitId);
  if (loadPct > 90) {
    issues.push(`Beban mendekati kapasitas maksimum (${loadPct.toFixed(1)}%)`);
  }

  if (params.freq < th.freqMin || params.freq > th.freqMax) {
    issues.push(`Frekuensi tidak stabil (${params.freq.toFixed(2)} Hz)`);
  }

  if (params.oilPressure < th.oilCritKpa) {
    issues.push(
      `Tekanan oli kritis rendah (${params.oilPressure.toFixed(0)} kPa)`
    );
  } else if (params.oilPressure < th.oilWarnKpa) {
    issues.push(`Tekanan oli rendah (${params.oilPressure.toFixed(0)} kPa)`);
  } else if (params.oilPressure > th.oilMaxKpa) {
    issues.push(
      `Tekanan oli terlalu tinggi (${params.oilPressure.toFixed(0)} kPa)`
    );
  }

  if (params.temp > th.tempCritC) {
    issues.push(`Suhu engine overheat (${params.temp.toFixed(1)} °C)`);
  } else if (params.temp > th.tempWarnC) {
    issues.push(`Suhu engine tinggi (${params.temp.toFixed(1)} °C)`);
  }

  if (params.rpm < th.rpmMin || params.rpm > th.rpmMax) {
    issues.push(`Putaran engine di luar nominal (${params.rpm.toFixed(0)} RPM)`);
  }

  if (spec.hasBatteryVdc && params.batteryVdc !== null) {
    if (params.batteryVdc < th.battMinVdc) {
      issues.push(`Tegangan aki rendah (${params.batteryVdc.toFixed(1)} VDC)`);
    } else if (params.batteryVdc > th.battMaxVdc) {
      issues.push(
        `Tegangan aki overcharge (${params.batteryVdc.toFixed(1)} VDC)`
      );
    }
  }

  if (
    typeof params.fuelLevelPct === "number" &&
    params.fuelLevelPct <= th.fuelLowPct
  ) {
    issues.push(`Level BBM tangki rendah (${params.fuelLevelPct.toFixed(0)}%)`);
  }

  if (typeof params.downtimeMinutes === "number" && params.downtimeMinutes > 0) {
    issues.push(`Tercatat downtime unit (${params.downtimeMinutes} menit)`);
  }

  return issues;
}

export function isCriticalAnomaly(anomalies: string[]): boolean {
  return anomalies.some((a) => /overheat|kritis|overload|downtime/i.test(a));
}

export function sortLogsChronologically(
  logs: GensetLogRecord[]
): GensetLogRecord[] {
  return [...logs].sort((a, b) => {
    const ka = `${a.date}T${a.time}`;
    const kb = `${b.date}T${b.time}`;
    return ka.localeCompare(kb);
  });
}

function calcRunningHoursForUnit(unitLogs: GensetLogRecord[]): number {
  if (unitLogs.length <= 1) return 0;
  const sorted = sortLogsChronologically(unitLogs);
  let total = 0;
  for (let i = 1; i < sorted.length; i++) {
    const diff = sorted[i].hourMeter - sorted[i - 1].hourMeter;
    if (diff > 0 && diff < 250) {
      total += diff;
    }
  }
  return Number(total.toFixed(1));
}

export function computeDriftAnalysis(
  sortedLogs: GensetLogRecord[]
): DriftMetric[] {
  if (sortedLogs.length < 2) return [];

  const mid = Math.floor(sortedLogs.length / 2);
  const early = sortedLogs.slice(0, Math.max(1, mid));
  const late = sortedLogs.slice(Math.max(1, mid));

  const avgOf = (
    arr: GensetLogRecord[],
    fn: (r: GensetLogRecord) => number
  ) => arr.reduce((sum, r) => sum + fn(r), 0) / arr.length;

  const buildMetric = (
    key: string,
    label: string,
    unit: string,
    fn: (r: GensetLogRecord) => number,
    decimals: number,
    opts: {
      warnDelta: number;
      critDelta: number;
      badDirection: "up" | "down" | "both";
      goodNote: string;
      upNote: string;
      downNote: string;
    }
  ): DriftMetric => {
    const earlyAvg = Number(avgOf(early, fn).toFixed(decimals));
    const lateAvg = Number(avgOf(late, fn).toFixed(decimals));
    const delta = Number((lateAvg - earlyAvg).toFixed(decimals));
    const pctChange =
      earlyAvg !== 0
        ? Number(((delta / Math.abs(earlyAvg)) * 100).toFixed(1))
        : 0;

    const absDelta = Math.abs(delta);
    const direction: "up" | "down" | "flat" =
      absDelta < Math.pow(10, -decimals) ? "flat" : delta > 0 ? "up" : "down";

    let severity: "normal" | "warning" | "critical" = "normal";
    const isBadDir =
      opts.badDirection === "both" ||
      (opts.badDirection === "up" && delta > 0) ||
      (opts.badDirection === "down" && delta < 0);

    if (isBadDir) {
      if (absDelta >= opts.critDelta) severity = "critical";
      else if (absDelta >= opts.warnDelta) severity = "warning";
    }

    const summary =
      severity === "normal"
        ? opts.goodNote
        : delta > 0
          ? opts.upNote
          : opts.downNote;

    return {
      key,
      label,
      unit,
      earlyAvg,
      lateAvg,
      delta,
      pctChange,
      direction,
      severity,
      summary,
    };
  };

  return [
    buildMetric("temp", "Suhu Engine", "°C", (r) => r.temp, 1, {
      warnDelta: 3.0,
      critDelta: 6.0,
      badDirection: "up",
      goodNote: "Temperatur pendinginan stabil sepanjang periode.",
      upNote: "Tren suhu meningkat — periksa level radiator, coolant & airflow.",
      downNote: "Suhu rata-rata menurun dalam batas aman.",
    }),
    buildMetric("oil", "Oil Pressure", "kPa", (r) => r.oilPressure, 0, {
      warnDelta: 25,
      critDelta: 50,
      badDirection: "down",
      goodNote: "Tekanan pelumasan konsisten pada rentang nominal.",
      upNote: "Tekanan oli meningkat dari rata-rata awal.",
      downNote: "Tren tekanan oli menurun — cek viskositas oli & filter oli.",
    }),
    buildMetric("kw", "Beban Aktif", "kW", (r) => r.kw, 1, {
      warnDelta: 35,
      critDelta: 70,
      badDirection: "up",
      goodNote: "Profil pembebanan listrik relatif konsisten.",
      upNote: "Beban aktif meningkat — pantau kapasitas & jadwal load sharing.",
      downNote: "Beban aktif menurun dibandingkan awal periode.",
    }),
    buildMetric(
      "volt",
      "Tegangan Rata-rata",
      "V",
      (r) => calculateVoltAvg(r.voltR, r.voltS, r.voltT),
      1,
      {
        warnDelta: 6,
        critDelta: 12,
        badDirection: "both",
        goodNote: "Regulasi AVR menjaga tegangan L-L tetap presisi.",
        upNote: "Tegangan bergeser naik — periksa setelan AVR.",
        downNote: "Tegangan bergeser turun — evaluasi voltage drop / AVR.",
      }
    ),
    buildMetric("freq", "Frekuensi", "Hz", (r) => r.freq, 2, {
      warnDelta: 0.25,
      critDelta: 0.6,
      badDirection: "both",
      goodNote: "Governor menjaga frekuensi stabil mendekati 50.00 Hz.",
      upNote: "Frekuensi cenderung naik — evaluasi governor speed droop.",
      downNote: "Frekuensi cenderung turun — cek beban kejut & fuel supply.",
    }),
    buildMetric(
      "unbal",
      "Unbalance Arus",
      "%",
      (r) => calculateAmpUnbalancePct(r.ampR, r.ampS, r.ampT),
      1,
      {
        warnDelta: 2.5,
        critDelta: 5.0,
        badDirection: "up",
        goodNote: "Distribusi arus R-S-T antar fasa tetap seimbang.",
        upNote:
          "Ketidakseimbangan fasa meningkat — periksa distribusi panel MDP.",
        downNote: "Keseimbangan arus antar fasa membaik.",
      }
    ),
  ];
}

export function computeMonthlyAnalytics(
  logs: GensetLogRecord[],
  monthFilter: string,
  unitFilter: "ALL" | GensetId,
  settings: PlantSettings = DEFAULT_PLANT_SETTINGS
): MonthlyAnalytics {
  const monthScoped =
    monthFilter === "ALL"
      ? logs
      : logs.filter((l) => l.date.startsWith(monthFilter));

  const unitStats: UnitSummaryStat[] = GENSET_UNIT_LIST.map((spec) => {
    const uLogs = monthScoped.filter((l) => l.unitId === spec.id);
    const allUnitLogs = logs.filter((l) => l.unitId === spec.id);
    const sampleCount = uLogs.length;
    const runningHours = calcRunningHoursForUnit(uLogs);
    const avgKw =
      sampleCount > 0
        ? Number((uLogs.reduce((s, r) => s + r.kw, 0) / sampleCount).toFixed(1))
        : 0;
    const peakKw =
      sampleCount > 0
        ? Number(Math.max(...uLogs.map((r) => r.kw)).toFixed(1))
        : 0;
    const avgLoadPct = sampleCount > 0 ? calculateLoadPct(avgKw, spec.id) : 0;
    const avgTemp =
      sampleCount > 0
        ? Number(
            (uLogs.reduce((s, r) => s + r.temp, 0) / sampleCount).toFixed(1)
          )
        : 0;
    const avgOil =
      sampleCount > 0
        ? Number(
            (
              uLogs.reduce((s, r) => s + r.oilPressure, 0) / sampleCount
            ).toFixed(0)
          )
        : 0;
    const avgFreq =
      sampleCount > 0
        ? Number(
            (uLogs.reduce((s, r) => s + r.freq, 0) / sampleCount).toFixed(2)
          )
        : 0;
    const avgFuelPct =
      sampleCount > 0
        ? Number(
            (
              uLogs.reduce((s, r) => s + (r.fuelLevelPct ?? 75), 0) /
              sampleCount
            ).toFixed(0)
          )
        : 0;
    const totalRefillLiters = Number(
      uLogs.reduce((s, r) => s + (r.fuelRefillLiters ?? 0), 0).toFixed(0)
    );
    const totalDowntimeMinutes = uLogs.reduce(
      (s, r) => s + (r.downtimeMinutes ?? 0),
      0
    );
    const downtimeHours = totalDowntimeMinutes / 60;
    const denomHours = Math.max(runningHours + downtimeHours, sampleCount > 0 ? 24 : 0);
    const availabilityPct =
      denomHours > 0
        ? Number(
            Math.max(
              0,
              Math.min(100, ((denomHours - downtimeHours) / denomHours) * 100)
            ).toFixed(2)
          )
        : 100;

    const findingLogs = uLogs.filter((r) => r.anomalies.length > 0);
    const openFindingsCount = findingLogs.filter(
      (r) => !r.findingResolved
    ).length;
    const lastHm =
      sampleCount > 0 ? Math.max(...uLogs.map((r) => r.hourMeter)) : null;

    const latestUnitHm =
      allUnitLogs.length > 0
        ? Math.max(...allUnitLogs.map((r) => r.hourMeter))
        : spec.defaultHm;
    const pmStatus = computePmStatus(
      spec.id,
      latestUnitHm,
      settings.thresholds[spec.id] ?? DEFAULT_UNIT_THRESHOLDS[spec.id]
    );

    return {
      unitId: spec.id,
      name: spec.name,
      kva: spec.kva,
      ratedKw: spec.ratedKw,
      owner: spec.owner,
      mode: spec.mode,
      sampleCount,
      runningHours,
      avgKw,
      peakKw,
      avgLoadPct,
      avgTemp,
      avgOil,
      avgFreq,
      avgFuelPct,
      totalRefillLiters,
      totalDowntimeMinutes,
      availabilityPct,
      findingsCount: findingLogs.length,
      openFindingsCount,
      lastHm,
      pmStatus,
    };
  });

  const filtered =
    unitFilter === "ALL"
      ? monthScoped
      : monthScoped.filter((l) => l.unitId === unitFilter);

  const sortedRecords = sortLogsChronologically(filtered);
  const totalRecords = sortedRecords.length;

  const totalRunningHours =
    unitFilter === "ALL"
      ? Number(unitStats.reduce((sum, u) => sum + u.runningHours, 0).toFixed(1))
      : calcRunningHoursForUnit(sortedRecords);

  const avgKw =
    totalRecords > 0
      ? Number(
          (sortedRecords.reduce((s, r) => s + r.kw, 0) / totalRecords).toFixed(
            1
          )
        )
      : 0;

  const peakKw =
    totalRecords > 0
      ? Number(Math.max(...sortedRecords.map((r) => r.kw)).toFixed(1))
      : 0;

  const avgLoadFactor =
    totalRecords > 0
      ? Number(
          (
            sortedRecords.reduce(
              (s, r) => s + calculateLoadPct(r.kw, r.unitId),
              0
            ) / totalRecords
          ).toFixed(1)
        )
      : 0;

  const avgFuelPct =
    totalRecords > 0
      ? Number(
          (
            sortedRecords.reduce((s, r) => s + (r.fuelLevelPct ?? 75), 0) /
            totalRecords
          ).toFixed(0)
        )
      : 0;

  const totalRefillLiters = Number(
    sortedRecords
      .reduce((s, r) => s + (r.fuelRefillLiters ?? 0), 0)
      .toFixed(0)
  );

  const totalDowntimeMinutes = sortedRecords.reduce(
    (s, r) => s + (r.downtimeMinutes ?? 0),
    0
  );

  const dtHours = totalDowntimeMinutes / 60;
  const totalBaseHours = Math.max(
    totalRunningHours + dtHours,
    totalRecords > 0 ? 24 : 0
  );
  const overallAvailabilityPct =
    totalBaseHours > 0
      ? Number(
          Math.max(
            0,
            Math.min(100, ((totalBaseHours - dtHours) / totalBaseHours) * 100)
          ).toFixed(2)
        )
      : 100;

  const logsWithFindings = sortedRecords.filter((r) => r.anomalies.length > 0);
  const openFindings = logsWithFindings.filter(
    (r) => !r.findingResolved
  ).length;
  const resolvedFindings = logsWithFindings.filter(
    (r) => r.findingResolved
  ).length;

  const driftMetrics = computeDriftAnalysis(sortedRecords);

  return {
    totalRecords,
    totalRunningHours,
    avgKw,
    peakKw,
    avgLoadFactor,
    avgFuelPct,
    totalRefillLiters,
    totalDowntimeMinutes,
    overallAvailabilityPct,
    totalFindings: logsWithFindings.length,
    openFindings,
    resolvedFindings,
    unitStats,
    driftMetrics,
    sortedRecords,
  };
}

export function getAvailableMonths(logs: GensetLogRecord[]): string[] {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const set = new Set<string>([currentMonth]);
  for (const log of logs) {
    if (log.date && log.date.length >= 7) {
      set.add(log.date.slice(0, 7));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function formatMonthLabel(monthKey: string): string {
  if (monthKey === "ALL") return "Semua Periode";
  const [y, m] = monthKey.split("-");
  const names = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  const idx = Number(m) - 1;
  if (!Number.isFinite(idx) || idx < 0 || idx > 11) return monthKey;
  return `${names[idx]} ${y}`;
}
