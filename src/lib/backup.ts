import { daysBetween, localDateKey } from "./dates";
import type { DoseEntry, DoseUnit } from "./doseLog";
import type { LengthUnit, Measurement, WeightUnit } from "./body";
import type { Schedule } from "./schedules";
import type { Severity, SymptomEntry } from "./symptoms";
import type { Cycle } from "./cycles";
import type { Theme } from "./theme";
import type { TitrationPlan } from "./titration";
import type { Vial } from "./vials";

// Backup files are plain JSON so they can be saved anywhere (Files, iCloud,
// email) and inspected by a person. Restores validate every record and skip
// anything malformed rather than letting a bad file corrupt the app.

export const BACKUP_APP = "fiala";
/** Backups made before the app was renamed from Peptide Compass. */
const LEGACY_BACKUP_APPS = ["peptide-compass"];
export const BACKUP_VERSION = 1;
export const BACKUP_REMINDER_DAYS = 30;

export interface BackupData {
  doses: DoseEntry[];
  vials: Vial[];
  schedules: Schedule[];
  /** Added later: missing from older backups. */
  measurements: Measurement[];
  symptoms: SymptomEntry[];
  /** Added with Fiala Plus planning: missing from older backups. */
  cycles: Cycle[];
  titrations: TitrationPlan[];
}

/** Added later: missing from older backups. */
export interface BackupSettings {
  weight?: WeightUnit;
  length?: LengthUnit;
  currency?: string;
  theme?: Theme;
  /** Peptides followed in News, by id. */
  following?: string[];
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  data: BackupData;
  settings?: BackupSettings;
}

export interface ParsedBackup {
  exportedAt?: string;
  data: BackupData;
  settings: BackupSettings;
  /** Records that failed validation and were left out. */
  skipped: number;
}

export class BackupError extends Error {}

export function buildBackup(data: BackupData, now = new Date(), settings?: BackupSettings): BackupFile {
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), data, settings };
}

export function backupFileName(now = new Date()): string {
  return `fiala-backup-${localDateKey(now)}.json`;
}

export function countRecords(d: BackupData): number {
  return d.doses.length + d.vials.length + d.schedules.length + d.measurements.length + d.symptoms.length + d.cycles.length + d.titrations.length;
}

export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError("This file isn't a Fiala backup (it couldn't be read as JSON).");
  }
  if (!isObject(raw) || !(raw.app === BACKUP_APP || LEGACY_BACKUP_APPS.includes(raw.app as string)) || !isObject(raw.data)) {
    throw new BackupError("This file isn't a Fiala backup.");
  }
  if (typeof raw.version !== "number" || raw.version > BACKUP_VERSION) {
    throw new BackupError("This backup was made by a newer version of Fiala. Refresh the app to update it, then try again.");
  }

  let skipped = 0;
  const pick = <T extends { id: string }>(list: unknown, valid: (x: unknown) => x is T): T[] => {
    if (list === undefined) return []; // not in older backups
    if (!Array.isArray(list)) {
      skipped++;
      return [];
    }
    const out = list.filter(valid);
    skipped += list.length - out.length;
    // The same record twice is one record.
    return [...new Map(out.map((x) => [x.id, x])).values()];
  };

  return {
    exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : undefined,
    data: {
      doses: pick(raw.data.doses, isDose),
      vials: pick(raw.data.vials, isVial),
      schedules: pick(raw.data.schedules, isSchedule),
      measurements: pick(raw.data.measurements, isMeasurement),
      symptoms: pick(raw.data.symptoms, isSymptom),
      cycles: pick(raw.data.cycles, isCycle),
      titrations: pick(raw.data.titrations, isTitration),
    },
    settings: parseSettings(raw.settings),
    skipped,
  };
}

function parseSettings(raw: unknown): BackupSettings {
  if (!isObject(raw)) return {};
  const one = <T extends string>(x: unknown, allowed: readonly T[]) => (allowed.includes(x as T) ? (x as T) : undefined);
  return {
    weight: one(raw.weight, ["kg", "lb", "st"]),
    length: one(raw.length, ["cm", "in"]),
    currency: str(raw.currency) ? raw.currency : undefined,
    theme: one(raw.theme, ["system", "light", "dark"]),
    following: Array.isArray(raw.following) ? raw.following.filter(str) : undefined,
  };
}

/** Adds incoming records whose id isn't already present; existing records win. */
export function mergeData(current: BackupData, incoming: BackupData): { data: BackupData; added: number } {
  let added = 0;
  const merge = <T extends { id: string }>(a: T[], b: T[]): T[] => {
    const ids = new Set(a.map((x) => x.id));
    const extra = b.filter((x) => !ids.has(x.id));
    added += extra.length;
    return [...a, ...extra];
  };
  return {
    data: {
      doses: merge(current.doses, incoming.doses),
      vials: merge(current.vials, incoming.vials),
      schedules: merge(current.schedules, incoming.schedules),
      measurements: merge(current.measurements, incoming.measurements),
      symptoms: merge(current.symptoms, incoming.symptoms),
      cycles: merge(current.cycles, incoming.cycles),
      titrations: merge(current.titrations, incoming.titrations),
    },
    added,
  };
}

export function backupIsDue(lastBackupAt: string | null, hasData: boolean, today = localDateKey()): boolean {
  if (!hasData) return false;
  if (!lastBackupAt) return true;
  const last = new Date(lastBackupAt);
  if (Number.isNaN(last.getTime())) return true;
  return daysBetween(localDateKey(last), today) >= BACKUP_REMINDER_DAYS;
}

// --- validation ---------------------------------------------------------

const UNITS: DoseUnit[] = ["mcg", "mg", "units"];
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
const str = (x: unknown): x is string => typeof x === "string" && x.length > 0;
const optStr = (x: unknown) => x === undefined || typeof x === "string";
const optDay = (x: unknown) => x === undefined || (typeof x === "string" && DATE_KEY.test(x));
const pos = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x > 0;
const peptideId = (x: unknown) => x === null || typeof x === "string";

export function isDose(x: unknown): x is DoseEntry {
  return (
    isObject(x) &&
    str(x.id) &&
    peptideId(x.peptideId) &&
    str(x.peptideName) &&
    pos(x.amount) &&
    UNITS.includes(x.unit as DoseUnit) &&
    str(x.takenAt) &&
    !Number.isNaN(Date.parse(x.takenAt)) &&
    optStr(x.site) &&
    optStr(x.notes) &&
    optStr(x.vialId) &&
    optStr(x.scheduleId) &&
    optDay(x.dueOn) &&
    (x.tzOffset === undefined || (Number.isInteger(x.tzOffset) && Math.abs(x.tzOffset as number) <= 24 * 60))
  );
}

export function isVial(x: unknown): x is Vial {
  return (
    isObject(x) &&
    str(x.id) &&
    peptideId(x.peptideId) &&
    str(x.peptideName) &&
    pos(x.vialMg) &&
    pos(x.waterMl) &&
    typeof x.mixedOn === "string" &&
    DATE_KEY.test(x.mixedOn) &&
    pos(x.discardAfterDays) &&
    typeof x.finished === "boolean" &&
    optStr(x.notes) &&
    (x.cost === undefined || pos(x.cost))
  );
}

export function isSchedule(x: unknown): x is Schedule {
  if (!isObject(x) || !isObject(x.frequency)) return false;
  const f = x.frequency;
  const freqOk =
    (f.kind === "weekly" && Array.isArray(f.days) && f.days.length > 0 && f.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) ||
    (f.kind === "interval" && Number.isInteger(f.everyDays) && (f.everyDays as number) > 0);
  return (
    freqOk &&
    str(x.id) &&
    peptideId(x.peptideId) &&
    str(x.peptideName) &&
    pos(x.amount) &&
    UNITS.includes(x.unit as DoseUnit) &&
    typeof x.time === "string" &&
    TIME.test(x.time) &&
    typeof x.startDate === "string" &&
    DATE_KEY.test(x.startDate) &&
    optDay(x.endDate) &&
    typeof x.active === "boolean" &&
    (x.pauses === undefined || (Array.isArray(x.pauses) && x.pauses.every((p) => isObject(p) && p.from !== undefined && optDay(p.from) && optDay(p.to)))) &&
    optStr(x.notes)
  );
}

const optPos = (x: unknown) => x === undefined || pos(x);

export function isMeasurement(x: unknown): x is Measurement {
  return (
    isObject(x) &&
    str(x.id) &&
    typeof x.date === "string" &&
    DATE_KEY.test(x.date) &&
    optPos(x.weightKg) &&
    optPos(x.waistCm) &&
    (x.weightKg !== undefined || x.waistCm !== undefined) &&
    optStr(x.notes)
  );
}

export function isSymptom(x: unknown): x is SymptomEntry {
  return (
    isObject(x) &&
    str(x.id) &&
    str(x.at) &&
    !Number.isNaN(Date.parse(x.at)) &&
    str(x.symptom) &&
    [1, 2, 3].includes(x.severity as Severity) &&
    optStr(x.relatedTo) &&
    optStr(x.notes)
  );
}

const wholeAtLeast = (x: unknown, min: number): x is number => Number.isInteger(x) && (x as number) >= min;

export function isCycle(x: unknown): x is Cycle {
  return (
    isObject(x) &&
    str(x.id) &&
    peptideId(x.peptideId) &&
    str(x.peptideName) &&
    typeof x.startDate === "string" &&
    DATE_KEY.test(x.startDate) &&
    wholeAtLeast(x.weeksOn, 1) &&
    wholeAtLeast(x.weeksOff, 0) &&
    wholeAtLeast(x.repeats, 1) &&
    optStr(x.notes)
  );
}

export function isTitration(x: unknown): x is TitrationPlan {
  return (
    isObject(x) &&
    str(x.id) &&
    str(x.productId) &&
    wholeAtLeast(x.stepIndex, 0) &&
    typeof x.stepStartedOn === "string" &&
    DATE_KEY.test(x.stepStartedOn) &&
    Array.isArray(x.history) &&
    x.history.every((h) => isObject(h) && wholeAtLeast(h.stepIndex, 0) && typeof h.startedOn === "string" && DATE_KEY.test(h.startedOn))
  );
}
