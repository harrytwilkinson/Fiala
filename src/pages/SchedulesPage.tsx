import { useState, type FormEvent } from "react";
import { DeleteButton } from "../components/DeleteButton";
import { useSwapFocus } from "../lib/focus";
import { Head, MiniDial } from "../components/Calibre";
import { Icon } from "../components/Icon";
import { PeptideField, choiceId, choiceName, emptyChoice, type PeptideChoice } from "../components/PeptideField";
import { TrackerNav } from "../components/TrackerNav";
import { addDays, formatDateKey, localDateKey, parseDateKey } from "../lib/dates";
import { amountProblem, parseAmount, parseWhole } from "../lib/numbers";
import { useDoseLog, type DoseEntry, type DoseUnit } from "../lib/doseLog";
import { saveFile } from "../lib/files";
import { allowRemindersOnTime, requestReminderPermission, useReminderPermission, useRemindersOnTime, type ReminderPermission } from "../lib/nativeReminders";
import { isNative } from "../lib/platform";
import { WEEKDAYS, describeFrequency, formatTime, isDueOn, paused, resumed, schedules, takenOn, toIcs, useSchedules, type Frequency, type Schedule } from "../lib/schedules";

export function SchedulesPage({ prefill }: { prefill: { peptide?: string } }) {
  const all = useSchedules();
  const [showForm, setShowForm] = useState(!!prefill.peptide || all.length === 0);
  const formSlot = useSwapFocus(showForm);

  return (
    <div className="page">
      <Head label="Tracker" title="Schedules">
        <div className="cal-count">
          <b>{all.filter((s) => s.active).length}</b>
          <span className="cal-label">active</span>
        </div>
      </Head>
      <TrackerNav current="tracker/schedules" />
      {isNative ? (
        <ReminderStatus />
      ) : (
        <p className="cal-fine">
          Set up a routine and it will show on your Today screen. Tap <strong>Add to calendar</strong> to get reminders
          on your phone, even when the app is closed.
        </p>
      )}

      <div ref={formSlot} className="slot">
        {showForm ? (
          <ScheduleForm prefill={prefill} onDone={() => setShowForm(false)} canCancel={all.length > 0} />
        ) : (
          <button type="button" className="button" onClick={() => setShowForm(true)}>
            New schedule
          </button>
        )}
      </div>

      <ul className="list">
        {all.map((s) => (
          <ScheduleCard key={s.id} schedule={s} />
        ))}
      </ul>
    </div>
  );
}

const PERMISSION_TEXT: Record<ReminderPermission, string> = {
  granted: "Reminders are on. You'll get a notification at each scheduled time.",
  prompt: "Turn on reminders to get a notification at each scheduled time.",
  denied: "Notifications are turned off for Fiala. To get reminders, allow notifications in your phone's Settings app.",
  unavailable: "",
};

function ReminderStatus() {
  const permission = useReminderPermission();
  const onTime = useRemindersOnTime();
  return (
    <div className={permission === "granted" ? "notice small" : "alert warn"}>
      {PERMISSION_TEXT[permission]}
      {permission === "granted" && !onTime && (
        <>
          {" "}
          They can arrive up to an hour late on this phone. To get them on time, allow <strong>Alarms &amp; reminders</strong> for Fiala.
          <div style={{ marginTop: "0.5rem" }}>
            <button type="button" className="button secondary small" onClick={() => void allowRemindersOnTime()}>
              Open the setting
            </button>
          </div>
        </>
      )}
      {permission === "prompt" && (
        <div style={{ marginTop: "0.5rem" }}>
          <button type="button" className="button small" onClick={() => void requestReminderPermission()}>
            Turn on reminders
          </button>
        </div>
      )}
    </div>
  );
}

/** The next day this schedule is due, from today (skipping any already logged), looking up to two months ahead. */
function nextDue(s: Schedule, entries: DoseEntry[], today: string, all: Schedule[]): string | undefined {
  for (let i = 0; i <= 62; i++) {
    const day = addDays(today, i);
    if (isDueOn(s, day) && !(i <= 1 && takenOn(s, entries, day, all))) return day;
  }
  return undefined;
}

function ScheduleCard({ schedule: s }: { schedule: Schedule }) {
  const entries = useDoseLog();
  const today = localDateKey();
  const fileName = `${s.peptideName.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-schedule.ics`;
  const all = useSchedules();
  const next = nextDue(s, entries, today, all);
  const monday = addDays(today, -((parseDateKey(today).getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    const state = !isDueOn(s, day) ? "" : takenOn(s, entries, day, all) ? "on" : day < today ? "miss" : "due";
    return { day, name: WEEKDAYS[(i + 1) % 7], state };
  });
  const weekWords = Object.entries({ on: "logged", miss: "not logged", due: "due" })
    .map(([state, word]) => [word, week.filter((d) => d.state === state).map((d) => d.name).join(", ")])
    .filter(([, days]) => days)
    .map((pair) => pair.join(" "))
    .join("; ");
  const [h, m] = s.time.split(":").map(Number);
  return (
    <li className={`card schedule-card${s.active ? "" : " finished"}`}>
      <div className="vial-top">
        <MiniDial hour={h + m / 60} muted={!s.active} />
        <span className="lib-main">
          <strong>{s.peptideName}</strong>
          <span className="lib-alias">
            {describeFrequency(s.frequency)} · {formatTime(s.time)}
          </span>
        </span>
        <span className="vial-left">
          <b>{s.amount}</b>
          <span className="cal-label">{s.unit}</span>
        </span>
      </div>

      <div className="week-row" role="img" aria-label={`This week: ${weekWords || "nothing due"}`}>
        {week.map(({ day, name, state }) => (
          <span key={day} className={`week-day${state ? ` ${state}` : ""}${day === today ? " now" : ""}`}>
            <i />
            {name.slice(0, 1)}
          </span>
        ))}
      </div>

      <dl className="spec">
        <div>
          <dt>{s.active ? "Next" : "Status"}</dt>
          <dd>{!s.active ? "Paused" : next ? `${next === today ? "Today" : formatDateKey(next, { weekday: "short", month: "short", day: "numeric" })}, ${formatTime(s.time)}` : "None planned"}</dd>
        </div>
        <div>
          <dt>Runs</dt>
          <dd>
            from {formatDateKey(s.startDate, { month: "short", day: "numeric", year: "numeric" })}
            {s.endDate && <> to {formatDateKey(s.endDate, { month: "short", day: "numeric", year: "numeric" })}</>}
          </dd>
        </div>
      </dl>
      {s.notes && <p className="cal-fine">{s.notes}</p>}

      <div className="card-tools">
        {!isNative && (
          <button type="button" className="pusher" onClick={() => saveFile(fileName, toIcs(s), "text/calendar", { title: `${s.peptideName} schedule` })}>
            <Icon name="calendar" />
            Add to calendar
          </button>
        )}
        <button type="button" className="pusher" onClick={() => schedules.update(s.id, s.active ? paused(s, today, !!takenOn(s, entries, today, all)) : resumed(s, today, entries))}>
          {s.active ? "Pause" : "Resume"}
        </button>
        <DeleteButton
          label={`Delete the ${s.peptideName} schedule`}
          ask={`Delete the ${s.peptideName} schedule? Calendar events you already added need to be removed in your calendar app.`}
          onDelete={() => schedules.remove(s.id)}
        />
      </div>
    </li>
  );
}

function ScheduleForm({ prefill, onDone, canCancel }: { prefill: { peptide?: string }; onDone: () => void; canCancel: boolean }) {
  const [peptide, setPeptide] = useState<PeptideChoice>(emptyChoice(prefill.peptide));
  const [amount, setAmount] = useState("");
  // Never assumed: mcg for mg is a thousand times out.
  const [unit, setUnit] = useState<DoseUnit | null>(null);
  const [kind, setKind] = useState<Frequency["kind"]>("weekly");
  const [days, setDays] = useState<number[]>([new Date().getDay()]);
  const [everyDays, setEveryDays] = useState("1");
  const [time, setTime] = useState("08:00");
  const [startDate, setStartDate] = useState(localDateKey());
  const [endDate, setEndDate] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const toggleDay = (d: number) => setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = choiceName(peptide);
    const value = parseAmount(amount);
    const n = parseWhole(everyDays);
    if (!name) return setError("Choose a peptide or enter a name.");
    const unclear = amountProblem(amount);
    if (unclear) return setError(unclear);
    if (!(value > 0)) return setError("Enter a dose greater than 0.");
    if (!unit) return setError("Choose mcg, mg or units.");
    if (kind === "weekly" && days.length === 0) return setError("Pick at least one day.");
    if (kind === "interval" && !(n > 0)) return setError("Enter how many days apart doses are, as a whole number.");
    if (!time) return setError("Enter a time.");
    if (!startDate) return setError("Enter a start date.");
    if (endDate && endDate < startDate) return setError("End date is before the start date.");
    schedules.add({
      peptideId: choiceId(peptide),
      peptideName: name,
      amount: value,
      unit,
      frequency: kind === "weekly" ? { kind, days } : { kind, everyDays: n },
      time,
      startDate,
      endDate: endDate || undefined,
      active: true,
      notes: notes.trim() || undefined,
    });
    // In the app, ask for notification permission the first time a schedule is saved.
    if (isNative) void requestReminderPermission();
    onDone();
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h2>New schedule</h2>
      <PeptideField value={peptide} onChange={setPeptide} />

      <label>
        <span>Dose</span>
        <div className="input-suffix">
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <div className="segmented" role="group" aria-label="Dose unit">
            {(["mcg", "mg", "units"] as const).map((u) => (
              <button type="button" key={u} className={unit === u ? "active" : ""} aria-pressed={unit === u} onClick={() => setUnit(u)}>
                {u}
              </button>
            ))}
          </div>
        </div>
      </label>

      <fieldset>
        <legend>How often</legend>
        <div className="segmented" role="group">
          <button type="button" className={kind === "weekly" ? "active" : ""} aria-pressed={kind === "weekly"} onClick={() => setKind("weekly")}>
            Days of the week
          </button>
          <button type="button" className={kind === "interval" ? "active" : ""} aria-pressed={kind === "interval"} onClick={() => setKind("interval")}>
            Every X days
          </button>
        </div>
        {kind === "weekly" ? (
          <div className="chips days">
            {WEEKDAYS.map((label, d) => (
              <button type="button" key={label} className={days.includes(d) ? "chip active" : "chip"} onClick={() => toggleDay(d)} aria-pressed={days.includes(d)}>
                {label}
              </button>
            ))}
          </div>
        ) : (
          <div className="input-suffix interval">
            <em>Every</em>
            <input inputMode="numeric" value={everyDays} onChange={(e) => setEveryDays(e.target.value)} aria-label="Days between doses" />
            <em>day(s)</em>
          </div>
        )}
      </fieldset>

      <div className="two-col">
        <label>
          <span>Time</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <label>
          <span>Start</span>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
      </div>
      <label>
        <span>End (optional)</span>
        <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
      </label>
      <label>
        <span>Notes</span>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. before breakfast" />
      </label>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="button" type="submit">
          Save schedule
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
