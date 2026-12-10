export type GensetId = "GS-1" | "GS-2" | "GS-3";

export type OperationMode = "AUTO" | "MANUAL";

export type PowerFactorType = "Lg" | "Ld";

export type ShiftName = "Shift 1 (Pagi)" | "Shift 2 (Siang)" | "Shift 3 (Malam)";

export type UserRole = "operator" | "supervisor";

export type EquipmentCheckKey =
  | "vanbelt"
  | "engineLeak"
  | "radiatorLeak"
  | "radiatorLevel"
  | "batteryWater"
  | "filterLeak";

export type EquipmentChecks = Record<EquipmentCheckKey, boolean>;

export interface UnitThresholds {
  oilWarnKpa: number;
  oilCritKpa: number;
  oilMaxKpa: number;
  tempWarnC: number;
  tempCritC: number;
  voltMin: number;
  voltMax: number;
  freqMin: number;
  freqMax: number;
  rpmMin: number;
  rpmMax: number;
  battMinVdc: number;
  battMaxVdc: number;
  fuelLowPct: number;
  pmIntervalHours: number;
  lastServiceHm: number;
}

export interface PlantSettings {
  supervisorPin?: string; // Server-only secret; omitted in public GET responses
  thresholds: Record<GensetId, UnitThresholds>;
  telegramBotToken: string;
  telegramChatId: string;
  autoAlertCritical: boolean;
}

export type PmServiceTier = "PM 250" | "PM 500" | "PM 1000" | "Corrective";

export interface PmServiceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  unitId: GensetId;
  pmTier: PmServiceTier;
  hourMeter: number;
  technician: string;
  vendorOrTeam: string;
  partsReplaced: string[];
  oilLiters: number;
  notes: string;
  loggedBy: string;
  createdAt: string;
}

export type AuditActionType =
  | "LOGIN_SUPERVISOR"
  | "LOGOUT_SUPERVISOR"
  | "CHANGE_PIN"
  | "CREATE_LOG"
  | "UPDATE_LOG"
  | "DELETE_LOG"
  | "RESOLVE_FINDING"
  | "REOPEN_FINDING"
  | "CLEAR_LOGS"
  | "RESET_LOGS"
  | "RECORD_PM"
  | "DELETE_PM"
  | "UPDATE_SETTINGS";

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  action: AuditActionType;
  unitId?: GensetId;
  summary: string;
}

export interface GensetUnitSpec {
  id: GensetId;
  name: string;
  shortName: string;
  kva: number;
  ratedKw: number; // kVA * 0.8
  owner: string;
  mode: OperationMode;
  modeTitle: string;
  modeSubtitle: string;
  hasBatteryVdc: boolean;
  kwMode: "direct" | "formula";
  defaultHm: number;
  accentHex: string;
}

export interface GensetFormState {
  date: string;
  time: string;
  shift: ShiftName;
  unitId: GensetId;
  operator: string;
  voltR: number; // R-S (V)
  voltS: number; // S-T (V)
  voltT: number; // T-R (V)
  voltN: number; // R-N (V)
  ampR: number;
  ampS: number;
  ampT: number;
  ampN: number;
  kw: number;
  freq: number;
  pf: number;
  pfType: PowerFactorType;
  oilPressure: number; // kPa
  temp: number; // °C
  rpm: number;
  batteryVdc: number; // VDC (only used for AUTO units)
  hourMeter: number;
  fuelLevelPct: number; // 0-100%
  fuelRefillLiters: number; // Liters added this check
  downtimeMinutes: number; // 0 if running smoothly
  equipment: EquipmentChecks;
  notes: string;
  photoDataUrl: string | null;
}

export interface GensetLogRecord {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  shift: ShiftName;
  unitId: GensetId;
  mode: OperationMode;
  operator: string;
  voltR: number;
  voltS: number;
  voltT: number;
  voltN: number;
  ampR: number;
  ampS: number;
  ampT: number;
  ampN: number;
  kw: number;
  freq: number;
  pf: number;
  pfType: PowerFactorType;
  oilPressure: number;
  temp: number;
  rpm: number;
  batteryVdc: number | null;
  hourMeter: number;
  fuelLevelPct: number;
  fuelRefillLiters: number;
  downtimeMinutes: number;
  equipment: EquipmentChecks;
  notes: string;
  photoDataUrl?: string | null;
  anomalies: string[];
  findingResolved: boolean;
  resolutionNote?: string;
}

export type BadgeTone = "emerald" | "sky" | "amber" | "rose";

export interface StatusBadge {
  label: string;
  tone: BadgeTone;
}

export interface DriftMetric {
  key: string;
  label: string;
  unit: string;
  earlyAvg: number;
  lateAvg: number;
  delta: number;
  pctChange: number;
  direction: "up" | "down" | "flat";
  severity: "normal" | "warning" | "critical";
  summary: string;
}

export interface PmStatus {
  unitId: GensetId;
  currentHm: number;
  lastServiceHm: number;
  nextServiceHm: number;
  intervalHours: number;
  hoursUsed: number;
  hoursRemaining: number;
  progressPct: number;
  nextPmTier: "PM 250" | "PM 500" | "PM 1000";
  tone: BadgeTone;
}

export interface UnitSummaryStat {
  unitId: GensetId;
  name: string;
  kva: number;
  ratedKw: number;
  owner: string;
  mode: OperationMode;
  sampleCount: number;
  runningHours: number;
  avgKw: number;
  peakKw: number;
  avgLoadPct: number;
  avgTemp: number;
  avgOil: number;
  avgFreq: number;
  avgFuelPct: number;
  totalRefillLiters: number;
  totalDowntimeMinutes: number;
  availabilityPct: number;
  findingsCount: number;
  openFindingsCount: number;
  lastHm: number | null;
  pmStatus: PmStatus;
}

export interface MonthlyAnalytics {
  totalRecords: number;
  totalRunningHours: number;
  avgKw: number;
  peakKw: number;
  avgLoadFactor: number;
  avgFuelPct: number;
  totalRefillLiters: number;
  totalDowntimeMinutes: number;
  overallAvailabilityPct: number;
  totalFindings: number;
  openFindings: number;
  resolvedFindings: number;
  unitStats: UnitSummaryStat[];
  driftMetrics: DriftMetric[];
  sortedRecords: GensetLogRecord[];
}
