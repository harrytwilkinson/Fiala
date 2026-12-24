import { memo, useMemo, useState, type FormEvent } from "react";
import { DeleteButton } from "../components/DeleteButton";
import { PeptideField, choiceId, choiceName, emptyChoice, type PeptideChoice } from "../components/PeptideField";
import { Head } from "../components/Calibre";
import { LogTape } from "../components/LogTape";
import { TrackerNav } from "../components/TrackerNav";
import { addDays, formatDateKey, localDateKey, localDateTimeValue } from "../lib/dates";
import { doses, lastSiteFor, siteLastUsed, toCsv, useDoseLog, type DoseEntry, type DoseUnit } from "../lib/doseLog";
import { SiteMap } from "../components/SiteMap";
import { TooMuch } from "../components/Warnings";
import { saveFile } from "../lib/files";
import { amountProblem, parseAmount } from "../lib/numbers";
import { href } from "../lib/router";
import { dueDay, schedules, useSchedules } from "../lib/schedules";
import { hasUnsaved } from "../lib/store";
import { doseStreak } from "../lib/streak";
import { defaultVialFor, useVials, type Vial } from "../lib/vials";
import { tapFeedback } from "../lib/haptics";

const NO_VIAL = "";
/** Saving the same dose again within this long is probably a second tap, so check first. */
const REPEAT_MS = 10 * 60_000;
/** Doses shown at first, and added by each "Show older". */
const HISTORY_PAGE = 50;

function groupByDay(entries: DoseEntry[]): [string, DoseEntry[]][] {
  const groups = new Map<string, DoseEntry[]>();
  for (const e of entries) {
    const day = new Date(e.takenAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    const list = groups.get(day);
    if (list) list.push(e);
    else groups.set(day, [e]);
  }
  return [...groups.entries()];
}

export interface TrackerPrefill {
  peptide?: string;
  amount?: string;
  unit?: string;
  schedule?: string;
  /** The scheduled day being logged, from Today. */
  due?: string;
  /** The vial the dose is coming from. */
  vial?: string;
}

export function TrackerPage({ prefill }: { prefill: TrackerPrefill }) {
  const entries = useDoseLog();
  const allVials = useVials();
  const allSchedules = useSchedules();
  // Only until its dose is saved: anything logged after that is a separate dose.
  const [schedule, setSchedule] = useState(() => (prefill.schedule ? schedules.get().find((s) => s.id === prefill.schedule) : undefined));
  const fromVial = prefill.vial ? allVials.find((v) => v.id === prefill.vial) : undefined;

  const [peptide, setPeptide] = useState<PeptideChoice>(() => {
    const known = schedule ?? fromVial;
    if (known && !known.peptideId) return { selected: "__custom__", customName: known.peptideName };
    return emptyChoice(known?.peptideId ?? prefill.peptide);
  });
  const [amount, setAmount] = useState(schedule ? String(schedule.amount) : (prefill.amount ?? ""));
  // Null until it's known: "0.25" saved as mcg when mg was meant is a thousand times out, so it's never assumed.
  const [chosenUnit, setChosenUnit] = useState<DoseUnit | null>(() => {
    const u = schedule?.unit ?? prefill.unit;
    return u === "mcg" || u === "mg" || u === "units" ? u : null;
  });
  const [site, setSite] = useState("");
  // Null = now, worked out when it's saved, so a form left open overnight doesn't log yesterday's time.
  const [takenAt, setTakenAt] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const peptideName = choiceName(peptide);
  const unit = chosenUnit ?? entries.find((e) => e.peptideName === peptideName)?.unit ?? allSchedules.find((s) => s.peptideName === peptideName)?.unit ?? null;
  const previousSite = peptideName ? lastSiteFor(entries, peptideName) : undefined;
  const vialOptions = allVials.filter((v) => !v.finished && v.peptideName === peptideName);
  // undefined = follow the default for the chosen peptide; "" = explicitly no vial
  const [vialChoice, setVialChoice] = useState<string | undefined>(fromVial?.id);
  // A vial picked for one peptide must never be charged for another, so the choice only stands while it matches.
  const choiceFits = vialChoice === NO_VIAL || vialOptions.some((v) => v.id === vialChoice);
  const vialId = (choiceFits ? vialChoice : undefined) ?? defaultVialFor(allVials, peptideName, entries)?.id ?? NO_VIAL;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!peptideName) return setError("Choose a peptide or enter a name.");
    const unclear = amountProblem(amount);
    if (unclear) return setError(unclear);
    if (!Number.isFinite(value) || value <= 0) return setError("Enter a dose greater than 0.");
    if (unit === "units" && !vialId) return setError("To log in syringe units, pick the vial it came from so the dose can be worked out.");
    if (!unit) return setError("Choose mcg, mg or units.");
    if (takenAt === "") return setError("Enter when you took it.");
    const when = takenAt === null ? new Date() : new Date(takenAt);
    const twin = entries.find((e) => e.peptideName === peptideName && e.amount === value && e.unit === unit && Math.abs(Date.parse(e.takenAt) - when.getTime()) < REPEAT_MS);
    if (twin && !confirm(`You've already logged ${value} ${unit} of ${peptideName} around this time. Log it again?`)) return;
    const onSchedule = schedule && schedule.peptideName === peptideName ? schedule : undefined;
    doses.add({
      peptideId: choiceId(peptide),
      peptideName,
      amount: value,
      unit,
      site: site || undefined,
      takenAt: when.toISOString(),
      tzOffset: when.getTimezoneOffset(),
      notes: notes.trim() || undefined,
      vialId: vialId || undefined,
      scheduleId: onSchedule?.id,
      // With another time typed in, that time decides which day it counts for.
      dueOn: onSchedule && takenAt === null ? dueDay(onSchedule, prefill.due, when) : undefined,
    });
    tapFeedback("success");
    setError("");
    setNotes("");
    setSite("");
    setTakenAt(null);
    setSchedule(undefined);
    setSaved(!hasUnsaved());
    setTimeout(() => setSaved(false), 2500);
  };

  const today = localDateKey();
  const tape = useMemo(() => <LogTape entries={entries} today={today} />, [entries, today]);
  const weekStart = addDays(today, -6);
  const weekCount = entries.filter((e) => localDateKey(new Date(e.takenAt)) >= weekStart).length;
  const streak = doseStreak(allSchedules, entries);
  const sinceLast = entries[0] ? (Date.now() - new Date(entries[0].takenAt).getTime()) / 3_600_000 : undefined;
  const lastAgo = sinceLast === undefined ? "nothing logged yet" : sinceLast < 1 ? "last dose under 1 h ago" : sinceLast < 48 ? `last dose ${Math.round(sinceLast)} h ago` : `last dose ${Math.round(sinceLast / 24)} d ago`;

  return (
    <div className="page">
      <Head label="Tracker" title="Dose log">
        <div className="cal-count">
          <b>{entries.length}</b>
          <span className="cal-label">logged</span>
        </div>
      </Head>
      <TrackerNav current="tracker" />

      <section className="readout tape-panel">
        <div className="readout-row">
          <span className="cal-label">Last four weeks</span>
          <span className="cal-label b">{lastAgo}</span>
        </div>
        {tape}
        <dl className="stats three flat">
          <div>
            <dt>This week</dt>
            <dd>
              {weekCount}
              <i>doses</i>
            </dd>
          </div>
          <div>
            <dt>Streak</dt>
            <dd>
              {streak}
              <i>{streak === 1 ? "day" : "days"}</i>
            </dd>
          </div>
          <div>
            <dt>Active vials</dt>
            <dd>{allVials.filter((v) => !v.finished).length}</dd>
          </div>
        </dl>
      </section>

      {schedule && (
        <p className="notice">
          Logging {prefill.due && prefill.due < today ? "yesterday's" : "today's"} scheduled dose of <strong>{schedule.peptideName}</strong>.
        </p>
      )}

      <div className="cal-sec-h log-h">
        <h2>Log a dose</h2>
        <i aria-hidden />
      </div>
      <form className="card form" onSubmit={submit}>
        <PeptideField
          value={peptide}
          onChange={(v) => {
            setPeptide(v);
            setVialChoice(undefined);
          }}
        />

        <label>
          <span>Dose</span>
          <div className="input-suffix">
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <div className="segmented" role="group" aria-label="Dose unit">
              {(["mcg", "mg", "units"] as const).map((u) => (
                <button type="button" key={u} className={unit === u ? "active" : ""} aria-pressed={unit === u} onClick={() => setChosenUnit(u)}>
                  {u}
                </button>
              ))}
            </div>
          </div>
        </label>

        {peptideName && (
          <label>
            <span>From vial</span>
            <select value={vialId} onChange={(e) => setVialChoice(e.target.value)}>
              <option value={NO_VIAL}>Not tracked</option>
              {vialOptions.map((v) => (
                <option key={v.id} value={v.id}>
                  {vialLabel(v)}
                </option>
              ))}
            </select>
            {vialOptions.length === 0 && (
              <small className="hint">
                No active {peptideName} vials. <a href={href("tracker/vials", { peptide: choiceId(peptide) ?? undefined })}>Add one</a> to track how much is left.
              </small>
            )}
          </label>
        )}

        <div>
          <span className="field-label">Injection site</span>
          <SiteMap value={site} onChange={setSite} lastUsed={siteLastUsed(entries)} />
          {previousSite && <small className="hint">Last {peptideName} dose: {previousSite}. Rotating sites helps prevent irritation.</small>}
        </div>

        <label>
          <span>When</span>
          <input type="datetime-local" value={takenAt ?? localDateTimeValue()} onChange={(e) => setTakenAt(e.target.value)} />
        </label>

        <label>
          <span>Notes</span>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="How you felt, side effects, etc." />
        </label>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button" type="submit">
          {saved ? "Saved ✓" : "Save dose"}
        </button>
      </form>
      <TooMuch />

      <div className="cal-sec-h log-h">
        <h2>History</h2>
        <i aria-hidden />
        {entries.length > 0 && (
          <button type="button" className="pusher" onClick={() => exportCsv(entries, allVials)}>
            Export CSV
          </button>
        )}
      </div>
      <p className="cal-fine">
        Your log is saved only on this device. <a href={href("backup")}>Back it up</a> so you don't lose it.
      </p>

      {entries.length === 0 ? <p className="cal-empty">No doses logged yet.</p> : <History entries={entries} vials={allVials} />}
    </div>
  );
}

function exportCsv(entries: DoseEntry[], all: Vial[]) {
  const byId = new Map(all.map((v) => [v.id, vialLabel(v)]));
  const csv = toCsv(entries, (e) => (e.vialId ? byId.get(e.vialId) : undefined));
  void saveFile(`fiala-dose-log-${localDateKey()}.csv`, csv, "text/csv", { title: "Fiala dose log" }).catch(() => alert("The file couldn't be saved. Check your device has space, then try again."));
}

const vialLabel = (v: Vial) => `${v.vialMg} mg vial mixed ${formatDateKey(v.mixedOn)}`;

/** Kept apart from the form, so typing a dose never redraws a long log. */
const History = memo(function History({ entries, vials }: { entries: DoseEntry[]; vials: Vial[] }) {
  const [limit, setLimit] = useState(HISTORY_PAGE);
  const vialOf = (e: DoseEntry) => {
    const v = e.vialId && vials.find((x) => x.id === e.vialId);
    return v ? vialLabel(v) : undefined;
  };
  const older = entries.length - limit;
  return (
    <>
      {groupByDay(entries.slice(0, limit)).map(([day, items]) => (
        <section key={day} className="history-day">
          <h3>{day}</h3>
          <ul className="dose-list">
            {items.map((e) => (
              <li key={e.id} className="log-row">
                <span className="log-time">{new Date(e.takenAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>
                <span className="dose-main">
                  <strong>{e.peptideName}</strong>
                  <span>{[e.site, vialOf(e)].filter(Boolean).join(" · ") || "No site recorded"}</span>
                  {e.notes && <em>{e.notes}</em>}
                </span>
                <b className="log-amt">
                  {e.amount}
                  <i>{e.unit}</i>
                </b>
                <DeleteButton label={`Delete this ${e.peptideName} entry`} ask={`Delete this ${e.peptideName} entry?`} onDelete={() => doses.remove(e.id)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {older > 0 && (
        <button type="button" className="button secondary" onClick={() => setLimit(limit + HISTORY_PAGE)}>
          Show older ({older} more)
        </button>
      )}
    </>
  );
});
