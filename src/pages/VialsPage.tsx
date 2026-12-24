import { useRef, useState, type FormEvent } from "react";
import { DeleteButton } from "../components/DeleteButton";
import { useSchedules } from "../lib/schedules";
import { Head, ReserveGauge } from "../components/Calibre";
import { useCurrency } from "../lib/currency";
import { formatMoney } from "../lib/insights";
import { PeptideField, choiceId, choiceName, emptyChoice, type PeptideChoice } from "../components/PeptideField";
import { TrackerNav } from "../components/TrackerNav";
import { formatDateKey, localDateKey } from "../lib/dates";
import { useDoseLog } from "../lib/doseLog";
import { useSwapFocus } from "../lib/focus";
import { fmt } from "../lib/reconstitution";
import { href } from "../lib/router";
import { DEFAULT_DISCARD_DAYS, concentrationMgPerMl, useVials, vialStatus, vials, type Vial, type VialStatus, runOutDates } from "../lib/vials";
import { tapFeedback } from "../lib/haptics";
import { amountProblem, parseAmount, parseWhole } from "../lib/numbers";

export interface VialPrefill {
  peptide?: string;
  vialMg?: string;
  waterMl?: string;
}

export function vialAlert(s: VialStatus): { tone: "danger" | "warn"; text: string } | undefined {
  if (s.expired) return { tone: "danger", text: `Past its discard date (${formatDateKey(s.discardOn)})` };
  if (s.empty) return { tone: "warn", text: "Empty: mark it finished" };
  if (s.expiringSoon) return { tone: "warn", text: s.daysUntilDiscard === 0 ? "Discard date is today" : `Discard in ${s.daysUntilDiscard} day${s.daysUntilDiscard === 1 ? "" : "s"}` };
  if (s.low) return { tone: "warn", text: `Running low: about ${s.dosesLeft} dose${s.dosesLeft === 1 ? "" : "s"} left` };
  return undefined;
}

export function VialsPage({ prefill }: { prefill: VialPrefill }) {
  const allVials = useVials();
  const entries = useDoseLog();
  const allSchedules = useSchedules();
  const [showForm, setShowForm] = useState(!!(prefill.peptide || prefill.vialMg) || allVials.length === 0);
  const [showFinished, setShowFinished] = useState(false);
  const formSlot = useSwapFocus(showForm);

  const active = allVials.filter((v) => !v.finished);
  const finished = allVials.filter((v) => v.finished);
  const runsOut = runOutDates(allVials, allSchedules, entries);

  return (
    <div className="page">
      <Head label="Tracker" title="Vials">
        <div className="cal-count">
          <b>{active.length}</b>
          <span className="cal-label">active</span>
        </div>
      </Head>
      <TrackerNav current="tracker/vials" />
      <p className="cal-fine">
        Keep track of each mixed vial: how much is left (worked out from the doses you log against it) and when to
        throw it away.
      </p>

      <div ref={formSlot} className="slot">
        {showForm ? (
          <VialForm prefill={prefill} onDone={() => setShowForm(false)} canCancel={allVials.length > 0} />
        ) : (
          <button type="button" className="button" onClick={() => setShowForm(true)}>
            Add a mixed vial
          </button>
        )}
      </div>

      <ul className="list">
        {active.map((v) => (
          <VialCard key={v.id} vial={v} status={vialStatus(v, entries)} runsOut={runsOut.get(v.id)} />
        ))}
      </ul>

      {finished.length > 0 && (
        <button type="button" className="link-button neutral" onClick={() => setShowFinished((s) => !s)}>
          {showFinished ? "Hide" : "Show"} finished vials ({finished.length})
        </button>
      )}
      {showFinished && (
        <ul className="list">
          {finished.map((v) => (
            <VialCard key={v.id} vial={v} status={vialStatus(v, entries)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function CostForm({ vial, onDone }: { vial: Vial; onDone: () => void }) {
  const currency = useCurrency();
  const [cost, setCost] = useState(vial.cost ? String(vial.cost) : "");
  const [error, setError] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const price = cost.trim() ? parseAmount(cost) : undefined;
    const unclear = amountProblem(cost);
    if (unclear) return setError(unclear);
    if (price !== undefined && !(price > 0)) return setError("Enter a cost greater than 0, or leave it blank.");
    vials.update(vial.id, { cost: price });
    onDone();
  };
  return (
    <form className="form cost-form" onSubmit={submit}>
      <label>
        <span>Cost of this vial</span>
        <div className="input-suffix">
          <input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} autoFocus />
          <em>{currency}</em>
        </div>
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="card-tools">
        <button type="submit" className="pusher on">
          Save cost
        </button>
        <button type="button" className="pusher" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function VialCard({ vial, status, runsOut }: { vial: Vial; status: VialStatus; runsOut?: string }) {
  const currency = useCurrency();
  const [pricing, setPricing] = useState(false);
  const costButton = useRef<HTMLButtonElement>(null);
  // The discard date has its own line below, so only repeat an alert when it says something else.
  const alert = vial.finished || (status.expiringSoon && !status.empty) ? undefined : vialAlert(status);
  const pct = Math.round(status.remainingFraction * 100);
  const d = status.daysUntilDiscard;
  return (
    <li className={`card vial-card${vial.finished ? " finished" : ""}`}>
      <div className="vial-top">
        <span role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${vial.peptideName} remaining`}>
          <ReserveGauge fraction={status.remainingFraction} low={status.low || status.empty} />
        </span>
        <span className="lib-main">
          <strong>{vial.peptideName}</strong>
          <span className="lib-alias">
            {vial.vialMg} mg + {vial.waterMl} mL
          </span>
        </span>
        <span className="vial-left">
          <b>{status.dosesLeft ?? fmt(status.remainingMg, 2)}</b>
          <span className="cal-label">{status.dosesLeft !== undefined ? `dose${status.dosesLeft === 1 ? "" : "s"} left` : "mg left"}</span>
        </span>
      </div>

      {alert && <p className={`alert ${alert.tone}`}>{alert.text}</p>}

      <dl className="spec">
        <div>
          <dt>Remaining</dt>
          <dd>
            {fmt(status.remainingMg, 3)} of {vial.vialMg} mg
          </dd>
        </div>
        <div>
          <dt>Strength</dt>
          <dd>{fmt(concentrationMgPerMl(vial), 3)} mg/mL</dd>
        </div>
        <div>
          <dt>Mixed</dt>
          <dd>
            {formatDateKey(vial.mixedOn)} · {status.daysSinceMixed === 0 ? "today" : `${status.daysSinceMixed} day${status.daysSinceMixed === 1 ? "" : "s"} ago`}
          </dd>
        </div>
        {!vial.finished && (
          <div>
            <dt>Discard by</dt>
            <dd className={d < 0 ? "bad" : d <= 3 ? "soon" : undefined}>
              {formatDateKey(status.discardOn)} · {d < 0 ? "past date" : d === 0 ? "today" : `${d} day${d === 1 ? "" : "s"}`}
            </dd>
          </div>
        )}
        {!vial.finished && runsOut && (
          <div>
            <dt>Runs out</dt>
            <dd>around {formatDateKey(runsOut)}</dd>
          </div>
        )}
        <div>
          <dt>Doses logged</dt>
          <dd>{status.dosesLogged}</dd>
        </div>
        {(vial.cost || __PLUS__) && (
          <div>
            <dt>Cost</dt>
            <dd>
              {vial.cost && formatMoney(vial.cost, currency)}{" "}
              <button type="button" className="link-button neutral" ref={costButton} aria-expanded={pricing} aria-label={`${vial.cost ? "Change" : "Add"} the cost of this ${vial.peptideName} vial`} onClick={() => setPricing(!pricing)}>
                {vial.cost ? "Change" : "Add"}
              </button>
            </dd>
          </div>
        )}
      </dl>
      {pricing && (
        <CostForm
          vial={vial}
          onDone={() => {
            setPricing(false);
            costButton.current?.focus();
          }}
        />
      )}
      {vial.notes && <p className="cal-fine">{vial.notes}</p>}

      <div className="card-tools">
        {!vial.finished && (
          <a className="pusher on" href={href("tracker", { vial: vial.id })}>
            Log dose
          </a>
        )}
        <button type="button" className="pusher" onClick={() => vials.update(vial.id, { finished: !vial.finished })}>
          {vial.finished ? "Reactivate" : "Finish"}
        </button>
        <DeleteButton label={`Delete this ${vial.peptideName} vial`} ask={`Delete this ${vial.peptideName} vial? Logged doses are kept, but any in syringe units lose their strength${vial.cost ? ", and its cost leaves your spending" : ""}. If it's used up, choose Finish instead.`} onDelete={() => vials.remove(vial.id)} />
      </div>
    </li>
  );
}

function VialForm({ prefill, onDone, canCancel }: { prefill: VialPrefill; onDone: () => void; canCancel: boolean }) {
  const [peptide, setPeptide] = useState<PeptideChoice>(emptyChoice(prefill.peptide));
  const [vialMg, setVialMg] = useState(prefill.vialMg ?? "");
  const [waterMl, setWaterMl] = useState(prefill.waterMl ?? "");
  const [mixedOn, setMixedOn] = useState(localDateKey());
  const [discardAfterDays, setDiscardAfterDays] = useState(String(DEFAULT_DISCARD_DAYS));
  const [notes, setNotes] = useState("");
  const [cost, setCost] = useState("");
  const currency = useCurrency();
  const [error, setError] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = choiceName(peptide);
    const mg = parseAmount(vialMg);
    const ml = parseAmount(waterMl);
    const days = parseWhole(discardAfterDays);
    if (!name) return setError("Choose a peptide or enter a name.");
    const unclear = amountProblem(vialMg) ?? amountProblem(waterMl) ?? amountProblem(cost);
    if (unclear) return setError(unclear);
    if (!(mg > 0)) return setError("Enter the amount of peptide in the vial.");
    if (!(ml > 0)) return setError("Enter how much water you added.");
    if (!(days > 0)) return setError("Enter how many days to keep the vial after mixing, as a whole number.");
    if (!mixedOn) return setError("Enter the date you mixed the vial.");
    const price = cost.trim() ? parseAmount(cost) : undefined;
    if (price !== undefined && !(price > 0)) return setError("Enter a cost greater than 0, or leave it blank.");
    vials.add({ peptideId: choiceId(peptide), peptideName: name, vialMg: mg, waterMl: ml, mixedOn, discardAfterDays: days, finished: false, notes: notes.trim() || undefined, cost: price });
    tapFeedback();
    onDone();
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h2>New mixed vial</h2>
      <PeptideField value={peptide} onChange={setPeptide} />
      <div className="two-col">
        <label>
          <span>Peptide in vial</span>
          <div className="input-suffix">
            <input inputMode="decimal" value={vialMg} onChange={(e) => setVialMg(e.target.value)} />
            <em>mg</em>
          </div>
        </label>
        <label>
          <span>Water added</span>
          <div className="input-suffix">
            <input inputMode="decimal" value={waterMl} onChange={(e) => setWaterMl(e.target.value)} />
            <em>mL</em>
          </div>
        </label>
      </div>
      <div className="two-col">
        <label>
          <span>Mixed on</span>
          <input type="date" value={mixedOn} max={localDateKey()} onChange={(e) => setMixedOn(e.target.value)} />
        </label>
        <label>
          <span>Discard after</span>
          <div className="input-suffix">
            <input inputMode="numeric" value={discardAfterDays} onChange={(e) => setDiscardAfterDays(e.target.value)} />
            <em>days</em>
          </div>
        </label>
      </div>
      <small className="hint">
        Many suppliers suggest using a mixed vial within about 4 weeks when refrigerated. Follow the guidance for your
        product.
      </small>
      <label>
        <span>Cost (optional)</span>
        <div className="input-suffix">
          <input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} />
          <em>{currency}</em>
        </div>
        <small className="hint">What you paid for this vial.{__PLUS__ && " Fiala Plus turns this into spend and cost-per-dose insights."}</small>
      </label>
      <label>
        <span>Notes</span>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Batch number, supplier, etc." />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="button" type="submit">
          Save vial
        </button>
        {canCancel && (
          <button type="button" className="button secondary" onClick={onDone}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
