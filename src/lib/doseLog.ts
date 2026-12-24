import { isDose } from "./backup";
import { createCollection } from "./store";

// Dose history is kept on-device only (localStorage). Nothing leaves the
// browser, which matters for health data. A sync backend can replace the
// collection later without touching the UI.

export type DoseUnit = "mcg" | "mg" | "units";

export const INJECTION_SITES = [
  "Abdomen – left",
  "Abdomen – right",
  "Thigh – left",
  "Thigh – right",
  "Upper arm – left",
  "Upper arm – right",
  "Glute – left",
  "Glute – right",
  "Other",
] as const;

export interface DoseEntry {
  id: string;
  /** Library id, or null for a custom compound. */
  peptideId: string | null;
  peptideName: string;
  amount: number;
  unit: DoseUnit;
  site?: string;
  /** ISO timestamp of when the dose was taken. */
  takenAt: string;
  notes?: string;
  /** Vial the dose was drawn from, for inventory tracking. */
  vialId?: string;
  /** Schedule this dose fulfils, for the Today view. */
  scheduleId?: string;
  /** The scheduled day it was logged for ("YYYY-MM-DD"), when it was logged from Today. */
  dueOn?: string;
  /** Date.getTimezoneOffset() where it was taken, so travelling doesn't move it to another day. */
  tzOffset?: number;
}

export function sortByDate(entries: DoseEntry[]): DoseEntry[] {
  return [...entries].sort((a, b) => b.takenAt.localeCompare(a.takenAt));
}

export const doses = createCollection<DoseEntry>("fiala:doses:v1", sortByDate, "peptide-compass:doses:v1", isDose);

export const useDoseLog = () => doses.use();

/** Most recently used site for a peptide, so the UI can suggest rotating. */
export function lastSiteFor(entries: DoseEntry[], peptideName: string): string | undefined {
  return entries.find((e) => e.peptideName === peptideName && e.site)?.site;
}

export function toCsv(entries: DoseEntry[]): string {
  const header = ["taken_at", "peptide", "amount", "unit", "site", "notes"];
  // Spreadsheets run text that starts like a formula, so those cells get a leading apostrophe to stay text.
  const esc = (v: string | number | undefined) => `"${String(v ?? "").replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`;
  const rows = entries.map((e) => [e.takenAt, e.peptideName, e.amount, e.unit, e.site, e.notes].map(esc).join(","));
  return [header.join(","), ...rows].join("\n");
}

/** Days since each injection site was last used (sites never used are absent). */
export function siteLastUsed(entries: DoseEntry[], now = new Date()): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of entries) {
    if (!e.site || out.has(e.site)) continue; // entries are newest first
    const days = Math.floor((now.getTime() - new Date(e.takenAt).getTime()) / 86_400_000);
    out.set(e.site, Math.max(0, days));
  }
  return out;
}

/**
 * The most rested standard site to suggest next: never-used sites first, then the one used longest ago.
 * Ties go to the earlier site in INJECTION_SITES (abdomen first). Undefined until a site has been logged.
 */
export function suggestSite(lastUsed: Map<string, number>): string | undefined {
  if (lastUsed.size === 0) return undefined;
  const rest = (site: string) => lastUsed.get(site) ?? Number.POSITIVE_INFINITY;
  let best: string | undefined;
  for (const site of INJECTION_SITES) {
    if (site === "Other") continue;
    if (best === undefined || rest(site) > rest(best)) best = site;
  }
  return best;
}
