// Pure math for reconstituting a lyophilized (freeze-dried) peptide vial with
// bacteriostatic water and drawing a dose into a U-100 insulin syringe.
//
// U-100 means 100 units per 1 mL, so 1 unit = 0.01 mL regardless of the
// syringe's total capacity.

import { parseAmount } from "./numbers";

export const UNITS_PER_ML = 100;

export type MassUnit = "mcg" | "mg";

export interface Syringe {
  id: string;
  label: string;
  capacityMl: number;
  /** Smallest graduation printed on the barrel, in units. */
  tickUnits: number;
}

export const SYRINGES: Syringe[] = [
  { id: "u100-0.3", label: "0.3 mL (30 units)", capacityMl: 0.3, tickUnits: 0.5 },
  { id: "u100-0.5", label: "0.5 mL (50 units)", capacityMl: 0.5, tickUnits: 1 },
  { id: "u100-1.0", label: "1.0 mL (100 units)", capacityMl: 1, tickUnits: 2 },
];

export function toMg(amount: number, unit: MassUnit): number {
  return unit === "mcg" ? amount / 1000 : amount;
}

export interface ReconstitutionInput {
  /** Peptide in the vial, in mg (as printed on the label). */
  vialMg: number;
  /** Bacteriostatic water added to the vial, in mL. */
  waterMl: number;
  /** Desired dose, in mg. */
  doseMg: number;
  syringe: Syringe;
}

/** What was typed in the converter's boxes, as numbers. One that can't be read is NaN, which validate() reports. */
export function readTyped(typed: { vialMg: string; waterMl: string; dose: string }, doseUnit: MassUnit, syringe: Syringe): ReconstitutionInput {
  return { vialMg: parseAmount(typed.vialMg), waterMl: parseAmount(typed.waterMl), doseMg: toMg(parseAmount(typed.dose), doseUnit), syringe };
}

export interface Between {
  /** The marks either side. `below` is 0 when the draw is under the first mark. */
  below: number;
  above: number;
  /** The smallest syringe with a mark exactly at this draw, if any. */
  better: Syringe | null;
}

export interface TooBig {
  /** Units the chosen syringe holds. */
  holds: number;
  /** The smallest syringe that holds the draw, if any. */
  fits: Syringe | null;
}

export interface ReconstitutionResult {
  concentrationMgPerMl: number;
  /** mcg of peptide in each syringe unit (0.01 mL). */
  mcgPerUnit: number;
  doseVolumeMl: number;
  /** Exact units to draw. Always show this one: rounding it to a mark would change the prescribed dose. */
  doseUnits: number;
  /** Set when doseUnits falls between two marks on the chosen syringe, otherwise null. */
  between: Between | null;
  /** Set when the draw is more than the chosen syringe holds, otherwise null. */
  tooBig: TooBig | null;
  dosesPerVial: number;
  warnings: string[];
}

export type ValidationError = { field: keyof Omit<ReconstitutionInput, "syringe">; message: string };

export function validate(input: ReconstitutionInput): ValidationError[] {
  const errors: ValidationError[] = [];
  const positive = (field: ValidationError["field"], label: string) => {
    const v = input[field];
    if (!Number.isFinite(v) || v <= 0) errors.push({ field, message: `${label} must be greater than 0` });
  };
  positive("vialMg", "Vial amount");
  positive("waterMl", "Water volume");
  positive("doseMg", "Dose");
  if (errors.length === 0 && input.doseMg > input.vialMg) {
    errors.push({ field: "doseMg", message: "Dose is larger than the total amount in the vial" });
  }
  return errors;
}

export function roundToTick(units: number, tickUnits: number): number {
  return Math.round(units / tickUnits) * tickUnits;
}

/** The marks either side of `units`, or null when it sits on a mark (to within what anyone could see). */
export function marksAround(units: number, tickUnits: number): { below: number; above: number } | null {
  if (Math.abs(roundToTick(units, tickUnits) - units) < 0.04) return null;
  const below = Math.floor(units / tickUnits) * tickUnits;
  return { below, above: below + tickUnits };
}

/** Units as shown to people: one decimal, or two for tiny draws. */
export const unitsText = (units: number): string => fmt(units, units < 1 ? 2 : 1);

/** "1 unit", "5 units", "0.5 units". */
export const unitsLabel = (units: number): string => `${unitsText(units)} ${unitsText(units) === "1" ? "unit" : "units"}`;

/** What to do when a draw has no mark of its own. It never suggests rounding, which would change the dose. */
export function marksNote(units: number, { below, above, better }: Between): string {
  const where = below > 0 ? `Between the ${fmt(below)} and ${fmt(above)} marks.` : `Below the first mark (${fmt(above)}).`;
  // 0.3 mL syringes are sold with whole-unit or half-unit marks, so say which one a half unit needs.
  const half = better !== null && !Number.isInteger(roundToTick(units, better.tickUnits));
  const fix = better
    ? `A ${better.capacityMl} mL syringe ${half ? "with half-unit marks shows" : "marks"} ${unitsText(units)} exactly.`
    : "A different amount of water can put it on a mark.";
  return `${where} ${fix}`;
}

/** Said beside the answer, where it can't be missed, when the draw doesn't fit the syringe. */
export function tooBigNote(units: number, { holds, fits }: TooBig): string {
  return `${unitsLabel(units)} won't fit: this syringe holds ${holds}. ${fits ? "Use a larger syringe, or less water." : "Use less water, or ask your pharmacist."}`;
}

export function calculate(input: ReconstitutionInput): ReconstitutionResult {
  const { vialMg, waterMl, doseMg, syringe } = input;

  const concentrationMgPerMl = vialMg / waterMl;
  const doseVolumeMl = doseMg / concentrationMgPerMl;
  const doseUnits = doseVolumeMl * UNITS_PER_ML;
  const mcgPerUnit = (concentrationMgPerMl * 1000) / UNITS_PER_ML;
  const capacityUnits = syringe.capacityMl * UNITS_PER_ML;
  // A draw that exactly fills the syringe can come out a hair over, e.g. 30.000000000000004.
  const holds = (s: Syringe) => doseUnits <= s.capacityMl * UNITS_PER_ML + 1e-6;
  const tooBig = holds(syringe) ? null : { holds: capacityUnits, fits: SYRINGES.find(holds) ?? null };
  const marks = tooBig ? null : marksAround(doseUnits, syringe.tickUnits);
  const better = SYRINGES.find((s) => holds(s) && !marksAround(doseUnits, s.tickUnits)) ?? null;
  const between = marks && { ...marks, better };

  const warnings: string[] = [];
  if (doseUnits < 2) {
    warnings.push(
      "Volumes under ~2 units are hard to measure accurately. Consider adding more water to the vial so each dose is a larger, easier-to-read volume.",
    );
  }
  if (waterMl > 10) {
    warnings.push("That is an unusually large water volume — double-check the vial size.");
  }

  return {
    concentrationMgPerMl,
    mcgPerUnit,
    doseVolumeMl,
    doseUnits,
    between,
    tooBig,
    dosesPerVial: vialMg / doseMg,
    warnings,
  };
}

/**
 * Reverse helper: how much water to add so that `doseMg` lands exactly on
 * `targetUnits` on a U-100 syringe.
 */
export function waterForTargetUnits(vialMg: number, doseMg: number, targetUnits: number): number {
  return (targetUnits / UNITS_PER_ML) * (vialMg / doseMg);
}

/** The dose held by `units` on a U-100 syringe, as a plain number string for a dose input (no grouping); blank for none. */
export function doseForUnits(units: number, vialMg: number, waterMl: number, unit: MassUnit): string {
  if (!(units > 0)) return "";
  const mg = (units / UNITS_PER_ML) * (vialMg / waterMl);
  const value = unit === "mcg" ? mg * 1000 : mg;
  const decimals = unit === "mcg" ? 1 : 4; // fine enough that a dose picked at a mark converts back to that mark
  return String(Number(value.toFixed(decimals)));
}

export function fmt(n: number, maxDecimals = 2): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: maxDecimals });
}

// ---------- Blends (several peptides mixed in one vial) ----------

export interface BlendComponent {
  name: string;
  /** Amount of this peptide in the vial, in mg. */
  mg: number;
}

export interface BlendInput {
  components: BlendComponent[];
  waterMl: number;
  /** Index of the component the prescribed dose refers to. */
  basis: number;
  /** Prescribed dose of the basis component, in mg. */
  doseMg: number;
  syringe: Syringe;
}

export interface BlendResult {
  /** The single-peptide result for the basis component (units to draw, warnings…). */
  basis: ReconstitutionResult;
  /** What the draw delivers of every component, in mg. */
  perDraw: { name: string; mg: number; mgPerMl: number }[];
}

export type BlendError = { field: "components" | "waterMl" | "doseMg"; message: string };

export function validateBlend(input: BlendInput): BlendError[] {
  const errors: BlendError[] = [];
  if (input.components.length < 2) errors.push({ field: "components", message: "Add at least two peptides" });
  else if (input.components.some((c) => !c.name.trim() || !Number.isFinite(c.mg) || c.mg <= 0))
    errors.push({ field: "components", message: "Give every peptide a name and an amount greater than 0" });
  if (!Number.isFinite(input.waterMl) || input.waterMl <= 0) errors.push({ field: "waterMl", message: "Water volume must be greater than 0" });
  const basis = input.components[input.basis];
  if (!Number.isFinite(input.doseMg) || input.doseMg <= 0) errors.push({ field: "doseMg", message: "Dose must be greater than 0" });
  else if (basis && Number.isFinite(basis.mg) && input.doseMg > basis.mg)
    errors.push({ field: "doseMg", message: `Dose is larger than the ${basis.name.trim() || "peptide"} in the vial` });
  return errors;
}

/**
 * Units to draw for a prescribed dose of one peptide in a blend, and how much of
 * each other peptide comes with that draw. Every peptide shares the same water,
 * so each one's concentration is its own mg ÷ the water volume.
 */
export function calculateBlend(input: BlendInput): BlendResult {
  const { components, waterMl, basis: i, doseMg, syringe } = input;
  const basis = calculate({ vialMg: components[i].mg, waterMl, doseMg, syringe });
  const drawMl = basis.doseVolumeMl;
  return {
    basis,
    perDraw: components.map((c) => ({ name: c.name.trim(), mgPerMl: c.mg / waterMl, mg: (c.mg / waterMl) * drawMl })),
  };
}
