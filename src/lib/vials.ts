import { addDays, daysBetween, localDateKey } from "./dates";
import type { DoseEntry } from "./doseLog";
import { UNITS_PER_ML } from "./reconstitution";
import { isDueOn, takenOn, type Schedule } from "./schedules";
import { isVial } from "./backup";
import { createCollection } from "./store";

// A reconstituted vial. Remaining peptide is derived from the doses logged
// against it, so editing or deleting a dose automatically corrects inventory.

export interface Vial {
  id: string;
  peptideId: string | null;
  peptideName: string;
  vialMg: number;
  waterMl: number;
  /** Local date ("YYYY-MM-DD") the vial was mixed. */
  mixedOn: string;
  /** Days after mixing the user wants to be warned to discard it. */
  discardAfterDays: number;
  finished: boolean;
  notes?: string;
  /** What the vial cost, in the user's chosen currency (Fiala Plus spend tracking). */
  cost?: number;
}

export const DEFAULT_DISCARD_DAYS = 28;
export const EXPIRY_WARNING_DAYS = 3;
export const LOW_DOSES_WARNING = 2;

export const vials = createCollection<Vial>(
  "fiala:vials:v1",
  (items) => [...items].sort((a, b) => Number(a.finished) - Number(b.finished) || b.mixedOn.localeCompare(a.mixedOn)),
  "peptide-compass:vials:v1",
  isVial,
);

export const useVials = () => vials.use();

export function concentrationMgPerMl(vial: Pick<Vial, "vialMg" | "waterMl">): number {
  return vial.vialMg / vial.waterMl;
}

/** Peptide mass in a logged dose, using the vial's concentration for syringe units. */
export function doseMg(entry: Pick<DoseEntry, "amount" | "unit">, vial: Pick<Vial, "vialMg" | "waterMl">): number {
  switch (entry.unit) {
    case "mcg":
      return entry.amount / 1000;
    case "mg":
      return entry.amount;
    case "units":
      return (entry.amount / UNITS_PER_ML) * concentrationMgPerMl(vial);
  }
}

export interface VialStatus {
  usedMg: number;
  remainingMg: number;
  remainingFraction: number;
  dosesLogged: number;
  /** Based on the most recent dose from this vial; undefined until one is logged. */
  dosesLeft?: number;
  /** How many doses of that size a full vial holds. */
  dosesTotal?: number;
  daysSinceMixed: number;
  discardOn: string;
  daysUntilDiscard: number;
  expired: boolean;
  expiringSoon: boolean;
  low: boolean;
  empty: boolean;
}

export function vialStatus(vial: Vial, entries: DoseEntry[], today = localDateKey()): VialStatus {
  const own = entries.filter((e) => e.vialId === vial.id);
  const usedMg = own.reduce((sum, e) => sum + doseMg(e, vial), 0);
  const remainingMg = Math.max(0, vial.vialMg - usedMg);
  // entries are newest-first, so own[0] is the latest dose
  const lastDoseMg = own[0] ? doseMg(own[0], vial) : undefined;
  const dosesLeft = lastDoseMg ? Math.floor(remainingMg / lastDoseMg + 1e-9) : undefined;
  const discardOn = addDays(vial.mixedOn, vial.discardAfterDays);
  const daysUntilDiscard = daysBetween(today, discardOn);
  const empty = remainingMg <= 1e-9;

  return {
    usedMg,
    remainingMg,
    remainingFraction: vial.vialMg > 0 ? remainingMg / vial.vialMg : 0,
    dosesLogged: own.length,
    dosesLeft,
    dosesTotal: lastDoseMg ? Math.floor(vial.vialMg / lastDoseMg + 1e-9) : undefined,
    daysSinceMixed: daysBetween(vial.mixedOn, today),
    discardOn,
    daysUntilDiscard,
    expired: daysUntilDiscard < 0,
    expiringSoon: daysUntilDiscard >= 0 && daysUntilDiscard <= EXPIRY_WARNING_DAYS,
    low: !empty && dosesLeft !== undefined && dosesLeft <= LOW_DOSES_WARNING,
    empty,
  };
}

/**
 * The active vial a new dose of this peptide should come from: the oldest one, so vials are used up in order.
 * Empty vials and ones past their discard date come last, so a forgotten old vial doesn't take the new one's doses.
 */
export function defaultVialFor(all: Vial[], peptideName: string, entries: DoseEntry[], today = localDateKey()): Vial | undefined {
  const worse = (v: Vial) => {
    const s = vialStatus(v, entries, today);
    return s.empty ? 2 : s.expired ? 1 : 0;
  };
  return all
    .filter((v) => !v.finished && v.peptideName === peptideName)
    .map((v) => ({ v, rank: worse(v) }))
    .sort((a, b) => a.rank - b.rank || a.v.mixedOn.localeCompare(b.v.mixedOn))[0]?.v;
}

/**
 * The day each active vial gives its last dose, by vial id, following the active schedules for its peptide. Vials of
 * the same peptide are used up in turn, oldest first, as new doses are logged. A vial has no date when nothing is
 * scheduled, when it's past its discard date, or when that date comes first: then it's thrown away, not used up.
 */
export function runOutDates(all: Vial[], allSchedules: Schedule[], entries: DoseEntry[], today = localDateKey(), horizonDays = 365): Map<string, string> {
  const out = new Map<string, string>();
  for (const name of new Set(all.map((v) => v.peptideName))) {
    const own = allSchedules.filter((s) => s.active && s.peptideName === name && (!s.endDate || s.endDate >= today));
    const inTurn = all
      .filter((v) => !v.finished && v.peptideName === name)
      .sort((a, b) => a.mixedOn.localeCompare(b.mixedOn))
      .map((vial) => {
        const { remainingMg, discardOn } = vialStatus(vial, entries, today);
        return { vial, left: remainingMg, discardOn };
      });
    // A hair of room for sums that come out as 0.24999999999999997.
    const holds = (v: (typeof inTurn)[number], s: Schedule) => v.left * (1 + 1e-9) >= doseMg(s, v.vial);
    for (let i = 0; i <= horizonDays && inTurn.length > 0; i++) {
      const day = addDays(today, i);
      for (const s of own) {
        if (!isDueOn(s, day) || (i <= 1 && takenOn(s, entries, day, allSchedules))) continue;
        const from = inTurn.find((v) => v.discardOn >= day && holds(v, s));
        if (!from) continue;
        from.left -= doseMg(s, from.vial);
        if (!own.some((x) => holds(from, x))) out.set(from.vial.id, day);
      }
    }
  }
  return out;
}
