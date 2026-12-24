import { useState } from "react";
import { BlendConverter } from "../components/BlendConverter";
import { ConverterNav } from "../components/ConverterNav";
import { Head, Sec } from "../components/Calibre";
import { Stepper } from "../components/Instrument";
import { DoseField, Readout } from "../components/Readout";
import {
  SYRINGES,
  calculate,
  doseForUnits,
  fmt,
  toMg,
  validate,
  waterForTargetUnits,
  type MassUnit,
} from "../lib/reconstitution";
import { amountProblem, parseAmount } from "../lib/numbers";
import { href } from "../lib/router";
import { TooMuch, Warnings } from "../components/Warnings";

// A general-purpose unit converter: it never suggests a dose and isn't tied to
// any particular compound. The user enters the dose they've been prescribed.
export function CalculatorPage({ blend }: { blend?: string }) {
  // Blends name the peptides in the vial, so store builds have the plain converter alone.
  return __FULL__ ? (
    <ConverterWithBlends blend={blend} />
  ) : (
    <div className="page">
      <Head label="Converter" title="Reconstitution" />
      <SingleConverter />
    </div>
  );
}

function ConverterWithBlends({ blend }: { blend?: string }) {
  const [mode, setMode] = useState<"single" | "blend">(blend ? "blend" : "single");
  return (
    <div className="page">
      <Head label="Converter" title="Reconstitution">
        <div className="segmented" role="group" aria-label="Vial type">
          <button type="button" className={mode === "single" ? "active" : ""} aria-pressed={mode === "single"} onClick={() => setMode("single")}>
            Single
          </button>
          <button type="button" className={mode === "blend" ? "active" : ""} aria-pressed={mode === "blend"} onClick={() => setMode("blend")} aria-label="Blend: several peptides in one vial">
            Blend
          </button>
        </div>
      </Head>
      <ConverterNav active="converter" />
      {mode === "single" ? (
        <SingleConverter />
      ) : (
        <>
          <p className="cal-fine">Enter the dose your clinician has prescribed. This tool only converts units. It doesn't recommend doses.</p>
          <BlendConverter initialStack={blend} />
        </>
      )}
    </div>
  );
}

function SingleConverter() {
  // All three start empty: a number nobody typed could be read as a suggestion, or be wrong for this vial.
  const [vialMg, setVialMg] = useState("");
  const [waterMl, setWaterMl] = useState("");
  const [dose, setDose] = useState("");
  const [doseUnit, setDoseUnit] = useState<MassUnit>("mcg");
  const [syringeId, setSyringeId] = useState(SYRINGES[2].id);
  const [targetUnits, setTargetUnits] = useState("10");

  const syringe = SYRINGES.find((s) => s.id === syringeId) ?? SYRINGES[2];
  const input = {
    vialMg: parseAmount(vialMg),
    waterMl: parseAmount(waterMl),
    doseMg: toMg(parseAmount(dose), doseUnit),
    syringe,
  };
  const errors = validate(input);
  const result = errors.length ? null : calculate(input);
  // An empty box isn't a mistake yet, so only what's been typed is questioned.
  const typed = { vialMg, waterMl, doseMg: dose };
  const errorFor = (f: keyof typeof typed) => (typed[f].trim() ? (amountProblem(typed[f]) ?? errors.find((e) => e.field === f)?.message) : undefined);
  const mixed = input.vialMg > 0 && input.waterMl > 0;
  const anyError = errorFor("vialMg") || errorFor("waterMl") || errorFor("doseMg");

  const target = parseAmount(targetUnits);
  const suggestedWater =
    Number.isFinite(input.vialMg) && input.vialMg > 0 && input.doseMg > 0 && target > 0
      ? waterForTargetUnits(input.vialMg, input.doseMg, target)
      : NaN;

  const logHref = result ? href("tracker", { amount: String(parseAmount(dose)), unit: doseUnit }) : undefined;

  return (
    <>
      <Readout
        syringe={syringe}
        onSyringe={setSyringeId}
        result={result}
        prompt={anyError ? "check the numbers below" : mixed ? "enter your dose below" : "enter your vial below"}
        onUnitsChange={mixed ? (u) => setDose(doseForUnits(u, input.vialMg, input.waterMl, doseUnit)) : undefined}
      />
      <p className="cal-fine">
        Drag along the scale to see the dose at any mark. Enter the dose your clinician has prescribed: this tool only
        converts units and doesn't recommend doses.
      </p>

      <div className="step-grid">
        <Stepper label="In the vial" unit="mg" value={vialMg} onChange={setVialMg} presets={[1, 2, 5, 10, 15, 20, 30, 50]} invalid={!!errorFor("vialMg")} />
        <Stepper label="Water added" unit="mL" value={waterMl} onChange={setWaterMl} step={0.5} min={0.5} invalid={!!errorFor("waterMl")} />
      </div>
      {(errorFor("vialMg") || errorFor("waterMl")) && <p className="error small" role="alert">{errorFor("vialMg") ?? errorFor("waterMl")}</p>}

      <DoseField dose={dose} unit={doseUnit} onDose={setDose} onUnit={setDoseUnit} error={errorFor("doseMg")} />

      <dl className="stats three">
        <div>
          <dt>Strength</dt>
          <dd>
            {result ? fmt(result.concentrationMgPerMl, 3) : "–"}
            <i>mg/mL</i>
          </dd>
        </div>
        <div>
          <dt>Per unit</dt>
          <dd>
            {result ? fmt(result.mcgPerUnit) : "–"}
            <i>mcg</i>
          </dd>
        </div>
        <div>
          <dt>Doses / vial</dt>
          <dd>{result ? fmt(Math.floor(result.dosesPerVial + 1e-9), 0) : "–"}</dd>
        </div>
      </dl>

      <Warnings items={result?.warnings ?? []} />

      <div className="cal-cta">
        {logHref ? (
          <a className="button" href={logHref}>
            Log this dose
          </a>
        ) : (
          <button type="button" className="button" disabled>
            Log this dose
          </button>
        )}
        <a className="button secondary" href={href("tracker/vials", { vialMg: input.vialMg > 0 ? input.vialMg : undefined, waterMl: input.waterMl > 0 ? input.waterMl : undefined })}>
          Save vial
        </a>
      </div>
      <p className="cal-fine">Double-check the result, and confirm with your pharmacist or clinician if you're unsure.</p>
      <TooMuch />

      <Sec title="Prefer a round number?">
        <p className="cal-fine">Pick how many units you'd like each dose to be, and this shows how much water puts it there.</p>
        <div className="step-grid">
          <Stepper label="Units per dose" unit="units" value={targetUnits} onChange={setTargetUnits} presets={[5, 10, 15, 20, 25, 30, 40, 50]} />
          <div className="stepper">
            <span className="cal-label">Water to add</span>
            <div className="water-to">
              <span className="val">
                <b>{Number.isFinite(suggestedWater) ? fmt(suggestedWater) : "–"}</b>
                <i>mL</i>
              </span>
              <button type="button" className="pusher" disabled={!Number.isFinite(suggestedWater)} onClick={() => setWaterMl(String(Math.round(suggestedWater * 100) / 100))}>
                Use
              </button>
            </div>
          </div>
        </div>
      </Sec>

      <Sec title="How the maths works">
        <p className="cal-fine">An example, not your numbers: a 5 mg vial with 2 mL of water and a 0.25 mg dose.</p>
        <ol className="steps">
          <li>
            <span>
              <strong>Concentration</strong> = peptide in vial ÷ water added. 5 mg ÷ 2 mL = 2.5 mg/mL.
            </span>
          </li>
          <li>
            <span>
              <strong>Volume per dose</strong> = dose ÷ concentration. 0.25 mg ÷ 2.5 mg/mL = 0.1 mL.
            </span>
          </li>
          <li>
            <span>
              <strong>Syringe units</strong> = volume × 100 on a U-100 syringe. 0.1 mL = 10 units.
            </span>
          </li>
        </ol>
        <p className="muted small">
          Adding more water doesn't change the dose, only how much liquid holds it. More water makes small doses
          easier to measure but means larger injection volumes.
        </p>
        <p className="muted small">
          Unfamiliar term? See the <a href={href("glossary")}>glossary</a>.
        </p>
      </Sec>

      <Sec title="Mixing tips">
        <ul className="cal-list">
          <li>Use a new, sterile syringe and needle to mix the vial, and another for every dose.</li>
          <li>Wipe vial tops with an alcohol swab and let them dry.</li>
          <li>Run the water slowly down the inside wall of the vial rather than spraying it onto the powder.</li>
          <li>Swirl or roll gently until dissolved. Don't shake, as it can damage the peptide.</li>
          <li>Label the vial with the date and concentration, and store it as directed.</li>
          <li>Never share or reuse needles or syringes.</li>
        </ul>
      </Sec>
    </>
  );
}
