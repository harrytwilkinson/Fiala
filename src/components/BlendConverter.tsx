import { useState } from "react";
import { Sec } from "./Calibre";
import { BLEND_LABEL_NOTE, STACKS, componentName, findStack } from "../data/stacks";
import { SYRINGES, calculateBlend, doseForUnits, fmt, toMg, validateBlend, type MassUnit } from "../lib/reconstitution";
import { amountProblem, parseAmount } from "../lib/numbers";
import { href } from "../lib/router";
import { Icon } from "./Icon";
import { Stepper } from "./Instrument";
import { DoseField, Readout } from "./Readout";

const PRESETS = /* @__PURE__ */ STACKS.filter((s) => s.exampleVial); // PURE: dropped from store builds along with the converter below

interface Row {
  name: string;
  mg: string;
}

function rowsFor(stackId?: string): Row[] {
  const stack = stackId ? findStack(stackId) : undefined;
  if (stack?.exampleVial) return stack.exampleVial.contents.map((c) => ({ name: componentName(c.peptideId), mg: String(c.mg) }));
  return [
    { name: "", mg: "" },
    { name: "", mg: "" },
  ];
}

/** "250 mcg" below 1 mg, "2.5 mg" from 1 mg up. */
function amount(mg: number): string {
  return mg < 1 ? `${fmt(mg * 1000, 1)} mcg` : `${fmt(mg, 3)} mg`;
}

// Converter for vials holding several peptides (e.g. GLOW). Like the single-peptide
// converter it never suggests a dose: the user enters the prescribed dose of one
// peptide, and it shows the units to draw and what else that draw contains.
export function BlendConverter({ initialStack }: { initialStack?: string }) {
  const [stackId, setStackId] = useState(initialStack && findStack(initialStack)?.exampleVial ? initialStack : "");
  const [rows, setRows] = useState<Row[]>(() => rowsFor(stackId));
  const [waterMl, setWaterMl] = useState("3");
  const [basis, setBasis] = useState(0);
  const [dose, setDose] = useState("");
  const [doseUnit, setDoseUnit] = useState<MassUnit>("mcg");
  const [syringeId, setSyringeId] = useState(SYRINGES[2].id);

  const syringe = SYRINGES.find((s) => s.id === syringeId) ?? SYRINGES[2];
  const input = {
    components: rows.map((r) => ({ name: r.name, mg: parseAmount(r.mg) })),
    waterMl: parseAmount(waterMl),
    basis: Math.min(basis, rows.length - 1),
    doseMg: toMg(parseAmount(dose), doseUnit),
    syringe,
  };
  // Don't nag about the dose until one has been typed.
  const errors = validateBlend(input).filter((e) => dose.trim() || e.field !== "doseMg");
  const result = dose.trim() && errors.length === 0 ? calculateBlend(input) : null;
  const unclear: Record<string, string | undefined> = {
    components: rows.map((r) => amountProblem(r.mg)).find(Boolean),
    waterMl: amountProblem(waterMl),
    doseMg: amountProblem(dose),
  };
  const errorFor = (f: string) => unclear[f] ?? errors.find((e) => e.field === f)?.message;
  const stack = stackId ? findStack(stackId) : undefined;
  const basisMg = input.components[input.basis]?.mg;
  // An untouched form isn't a mistake, so don't complain about it yet.
  const touched = rows.some((r) => r.name.trim() || r.mg.trim());

  const usePreset = (id: string) => {
    setStackId(id);
    setRows(rowsFor(id));
    setBasis(0);
  };
  const updateRow = (i: number, patch: Partial<Row>) => {
    setStackId("");
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  };
  const removeRow = (i: number) => {
    setStackId("");
    setRows(rows.filter((_, j) => j !== i));
    if (basis >= i && basis > 0) setBasis(basis - 1);
  };

  return (
    <>
      <Readout
        syringe={syringe}
        onSyringe={setSyringeId}
        result={result?.basis ?? null}
        prompt={errors.some((e) => e.field === "components") ? "fill in the vial below" : errors.length ? "check the numbers below" : "enter a dose below"}
        onUnitsChange={
          basisMg > 0 && input.waterMl > 0 ? (u) => setDose(doseForUnits(u, basisMg, input.waterMl, doseUnit)) : undefined
        }
      />
      <p className="cal-fine">
        For a vial that holds more than one peptide, such as GLOW. Enter each amount from the label, then the prescribed dose of
        one of them.
      </p>

      <Sec title="In the vial">
        <div className="chips scroll">
          {PRESETS.map((s) => (
            <button type="button" key={s.id} className={stackId === s.id ? "chip active" : "chip"} aria-pressed={stackId === s.id} onClick={() => usePreset(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
        {stack && <p className="cal-fine">Example label amounts. {BLEND_LABEL_NOTE}</p>}
        <div className="blend-rows">
          {rows.map((r, i) => (
            <div className="blend-row" key={i}>
              <input value={r.name} onChange={(e) => updateRow(i, { name: e.target.value })} placeholder={`Peptide ${i + 1}`} aria-label={`Peptide ${i + 1} name`} />
              <span className="val">
                <input inputMode="decimal" value={r.mg} placeholder="–" style={{ width: `${Math.max(4, r.mg.length)}ch` }} onChange={(e) => updateRow(i, { mg: e.target.value })} aria-label={`${r.name || `Peptide ${i + 1}`} amount in mg`} />
                <i>mg</i>
              </span>
              {rows.length > 2 && (
                <button type="button" className="icon-btn" onClick={() => removeRow(i)} aria-label={`Remove ${r.name || `peptide ${i + 1}`}`}>
                  <Icon name="minus" />
                </button>
              )}
            </div>
          ))}
        </div>
        <button type="button" className="pusher" onClick={() => setRows([...rows, { name: "", mg: "" }])}>
          Add peptide
        </button>
        {touched && errorFor("components") && <p className="error small">{errorFor("components")}</p>}
      </Sec>

      <div className="step-grid">
        <Stepper label="Water added" unit="mL" value={waterMl} onChange={setWaterMl} step={0.5} min={0.5} invalid={!!errorFor("waterMl")} />
        <label className="stepper pick">
          <span>Dose is for</span>
          <select value={input.basis} onChange={(e) => setBasis(Number(e.target.value))}>
            {rows.map((r, i) => (
              <option key={i} value={i}>
                {r.name.trim() || `Peptide ${i + 1}`}
              </option>
            ))}
          </select>
        </label>
      </div>
      {errorFor("waterMl") && <p className="error small">{errorFor("waterMl")}</p>}

      <DoseField dose={dose} unit={doseUnit} onDose={setDose} onUnit={setDoseUnit} error={errorFor("doseMg")} />

      {result && (
        <>
          {result.basis.warnings.length > 0 && (
            <ul className="warnings">
              {result.basis.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          <Sec title="This draw contains" right={<span className="cal-label b">{fmt(Math.floor(result.basis.dosesPerVial + 1e-9), 0)} draws / vial</span>}>
            <table className="blend-table">
              <thead>
                <tr>
                  <th scope="col">Peptide</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Per unit</th>
                </tr>
              </thead>
              <tbody>
                {result.perDraw.map((c, i) => (
                  <tr key={i} className={i === input.basis ? "basis" : undefined}>
                    <th scope="row">{c.name}</th>
                    <td>{amount(c.mg)}</td>
                    <td className="muted">{fmt((c.mgPerMl * 1000) / 100, 1)} mcg</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="cal-fine">
              Every draw contains all the peptides in the vial, in the same ratio. Double-check the result, and confirm with your
              pharmacist or clinician if you're unsure.
            </p>
          </Sec>
          <div className="cal-cta">
            <a
              className="button wide"
              href={href("tracker", { peptide: stack ? `stack:${stack.id}` : undefined, amount: String(Math.round(result.basis.doseUnits * 100) / 100), unit: "units" })}
            >
              Log this dose
            </a>
          </div>
        </>
      )}

      <Sec title="How blends work">
        <p className="small">
          All the peptides share the same water, so each one's concentration is its own amount ÷ the water. For GLOW (50 mg
          GHK-Cu, 10 mg BPC-157, 10 mg TB-500) in 3 mL, BPC-157 is 3.33 mg/mL. A 0.5 mg BPC-157 dose is 0.15 mL (15 units),
          and that same draw also contains 0.5 mg of TB-500 and 2.5 mg of GHK-Cu.
        </p>
      </Sec>
    </>
  );
}
