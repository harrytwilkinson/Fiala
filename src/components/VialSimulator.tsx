import { useState } from "react";
import { SYRINGES, calculate, doseForUnits, fmt, toMg, unitsText, validate, type MassUnit } from "../lib/reconstitution";
import { amountProblem, parseAmount } from "../lib/numbers";
import { href } from "../lib/router";
import { FREQUENCIES, MIXED_SHELF_DAYS, daysParts, mixRow, vialDuration, vialLabel, waterOptions } from "../lib/vialGuide";
import { Figures, Sec } from "./Calibre";
import { Stepper } from "./Instrument";
import { DoseField, Readout } from "./Readout";

/**
 * The converter preset to one peptide and vial size, with its mixing table. Used by the app's vial guides and
 * by the website's. Like the converter it never suggests a dose: that field starts empty.
 */
export function VialSimulator({ peptideId, vialMg }: { peptideId: string; vialMg: number }) {
  const waters = waterOptions(vialMg);
  const [waterMl, setWaterMl] = useState(String(waters[1]));
  const [dose, setDose] = useState("");
  const [doseUnit, setDoseUnit] = useState<MassUnit>(vialMg < 1 ? "mcg" : "mg");
  const [syringeId, setSyringeId] = useState(SYRINGES[2].id);
  // Not chosen for the reader: many of these are taken weekly, and a default could be read as advice.
  const [frequencyId, setFrequencyId] = useState("");

  const syringe = SYRINGES.find((s) => s.id === syringeId) ?? SYRINGES[2];
  const water = parseAmount(waterMl);
  const doseMg = toMg(parseAmount(dose), doseUnit);
  const hasDose = dose.trim() !== "";
  const input = { vialMg, waterMl: water, doseMg, syringe };
  const errors = validate(input).filter((e) => hasDose || e.field !== "doseMg");
  const waterError = amountProblem(waterMl) ?? errors.find((e) => e.field === "waterMl")?.message;
  const doseError = amountProblem(dose) ?? (hasDose ? errors.find((e) => e.field === "doseMg")?.message : undefined);
  const result = hasDose && errors.length === 0 ? calculate(input) : null;
  const frequency = FREQUENCIES.find((f) => f.id === frequencyId);
  const duration = result ? vialDuration(vialMg, doseMg, frequency?.perDay ?? 1) : null;
  const lasts = duration && frequency ? daysParts(duration.days) : null;
  const mix = Number.isFinite(water) && water > 0 ? mixRow(vialMg, water) : null;

  return (
    <>
      <Readout
        syringe={syringe}
        onSyringe={setSyringeId}
        result={result}
        prompt={errors.length ? "check the numbers below" : "enter your dose below"}
        onUnitsChange={mix ? (u) => setDose(doseForUnits(u, vialMg, water, doseUnit)) : undefined}
      />

      <div className="step-grid">
        <Stepper label="Water added" unit="mL" value={waterMl} onChange={setWaterMl} presets={waters} invalid={!!waterError} />
        <label className="stepper pick">
          <span>How often</span>
          <select value={frequencyId} onChange={(e) => setFrequencyId(e.target.value)}>
            <option value="">Choose</option>
            {FREQUENCIES.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {waterError && <p className="error small">{waterError}</p>}

      <DoseField dose={dose} unit={doseUnit} onDose={setDose} onUnit={setDoseUnit} error={doseError} />

      <Figures
        items={[
          { label: "Per unit", value: mix ? fmt(mix.mcgPerUnit) : "–", unit: "mcg" },
          { label: "Doses / vial", value: duration ? String(duration.doses) : "–" },
          { label: "Vial lasts", value: lasts ? lasts.value : "–", unit: lasts?.unit },
        ]}
      />

      {result && (result.warnings.length > 0 || (frequency && duration && duration.days > MIXED_SHELF_DAYS)) && (
        <ul className="warnings">
          {result.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
          {frequency && duration && duration.days > MIXED_SHELF_DAYS && (
            <li>
              At this rate the vial lasts longer than about 4 weeks. Mixed peptides often aren't stable that long, so check the
              supplier's use-by guidance for mixed vials.
            </li>
          )}
        </ul>
      )}

      <div className="cal-cta">
        {result ? (
          <a className="button" href={href("tracker", { peptide: peptideId, amount: String(parseAmount(dose)), unit: doseUnit })}>
            Log this dose
          </a>
        ) : (
          <button type="button" className="button" disabled>
            Log this dose
          </button>
        )}
        <a className="button secondary" href={href("tracker/vials", { peptide: peptideId, vialMg, waterMl: water > 0 ? water : undefined })}>
          Save vial
        </a>
      </div>

      <Sec title={<>Mixing table · {vialLabel(vialMg)} vial</>}>
        <table className="blend-table">
          <thead>
            <tr>
              <th scope="col">Water</th>
              <th scope="col">Strength</th>
              <th scope="col">1 unit</th>
              <th scope="col">10 units</th>
              {result && <th scope="col">Draw</th>}
            </tr>
          </thead>
          <tbody>
            {waters.map((w) => {
              const row = mixRow(vialMg, w);
              return (
                <tr key={w} className={w === water ? "basis" : undefined}>
                  <th scope="row">{w} mL</th>
                  <td>{fmt(row.mgPerMl, 3)} mg/mL</td>
                  <td>{fmt(row.mcgPerUnit)} mcg</td>
                  <td>{row.mgPer10Units < 1 ? `${fmt(row.mgPer10Units * 1000)} mcg` : `${fmt(row.mgPer10Units)} mg`}</td>
                  {result && <td>{unitsText((doseMg / row.mgPerMl) * 100)} u</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="cal-fine">
          What each mark on a U-100 insulin syringe holds. More water doesn't change the dose, only how much liquid holds it. It
          makes small doses easier to measure.
        </p>
      </Sec>
    </>
  );
}

/** How to mix any vial. General guidance, with no amounts. */
export function MixSteps() {
  return (
    <>
      <ol className="steps">
        <li>Wash your hands. Wipe the tops of the peptide vial and the water vial with an alcohol swab and let them dry.</li>
        <li>Draw up the amount of bacteriostatic water you've chosen with a fresh syringe.</li>
        <li>Push the needle through the rubber top and let the water run slowly down the inside wall, not straight onto the powder.</li>
        <li>Swirl or roll the vial gently until the powder dissolves. Don't shake it.</li>
        <li>Label the vial with the date and strength, and keep it in the fridge.</li>
        <li>Use a new sterile syringe for every dose, and never share needles.</li>
      </ol>
      <p className="cal-fine">If the liquid is cloudy or has bits in it when it shouldn't, don't use it.</p>
    </>
  );
}
