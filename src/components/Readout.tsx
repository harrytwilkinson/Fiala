import { parseDecimal } from "../lib/decimal";
import { SYRINGES, fmt, marksNote, unitsLabel, unitsText, type MassUnit, type ReconstitutionResult, type Syringe } from "../lib/reconstitution";
import { Odometer, Thumbwheel } from "./Instrument";
import { SyringeVisual } from "./SyringeVisual";

interface ReadoutProps {
  syringe: Syringe;
  onSyringe: (id: string) => void;
  /** Null while there's nothing to show yet. */
  result: Pick<ReconstitutionResult, "doseUnits" | "doseVolumeMl" | "between"> | null;
  /** Says what's needed while there's no result. */
  prompt: string;
  /** Makes the syringe draggable. */
  onUnitsChange?: (units: number) => void;
}

/** The converter's main panel: units to draw on a rolling counter, over the syringe itself. */
export function Readout({ syringe, onSyringe, result, prompt, onUnitsChange }: ReadoutProps) {
  const better = result?.between?.better;
  return (
    <section className="readout" aria-live="polite">
      <div className="readout-row">
        <span className="cal-label">Draw to</span>
        <span className="cal-label b">{result ? `= ${fmt(result.doseVolumeMl, 3)} mL` : prompt}</span>
      </div>
      <p className={result ? "result-big" : "result-big off"}>
        <Odometer value={result ? unitsText(result.doseUnits) : "0"} label={result ? unitsLabel(result.doseUnits) : "No result yet"} /> <span>units</span>
      </p>
      <SyringeVisual syringe={syringe} units={result?.doseUnits ?? 0} onUnitsChange={onUnitsChange} />
      <div className="readout-row">
        <label className="syr-pick">
          <span className="sr-only">Syringe size (U-100 insulin)</span>
          <select value={syringe.id} onChange={(e) => onSyringe(e.target.value)}>
            {SYRINGES.map((s) => (
              <option key={s.id} value={s.id}>
                U-100 · {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {result?.between && (
        <div className="readout-note">
          <p>{marksNote(result.doseUnits, result.between)}</p>
          {better && (
            <button type="button" className="pusher" onClick={() => onSyringe(better.id)}>
              Show {better.capacityMl} mL
            </button>
          )}
        </div>
      )}
    </section>
  );
}

interface DoseFieldProps {
  label?: string;
  dose: string;
  unit: MassUnit;
  onDose: (dose: string) => void;
  onUnit: (unit: MassUnit) => void;
  error?: string;
}

/** The prescribed dose: type it, or nudge it with the thumbwheel. Never filled in for the reader. */
export function DoseField({ label = "Prescribed dose", dose, unit, onDose, onUnit, error }: DoseFieldProps) {
  const step = unit === "mcg" ? 10 : 0.05;
  return (
    <>
      <div className="dose-set">
        <span className="cal-label">{label}</span>
        <span className="val">
          <input inputMode="decimal" value={dose} placeholder="–" onChange={(e) => onDose(e.target.value)} aria-label={`Prescribed dose per injection (${unit})`} aria-invalid={!!error} />
          <span className="segmented" role="group" aria-label="Dose unit">
            {(["mcg", "mg"] as const).map((u) => (
              <button type="button" key={u} className={unit === u ? "active" : ""} aria-pressed={unit === u} onClick={() => onUnit(u)}>
                {u}
              </button>
            ))}
          </span>
        </span>
      </div>
      <Thumbwheel label={`Prescribed dose in ${unit}`} value={parseDecimal(dose)} step={step} min={step} onChange={(v) => onDose(String(Math.round(v * 100) / 100))} />
      {error && <p className="error small">{error}</p>}
    </>
  );
}
