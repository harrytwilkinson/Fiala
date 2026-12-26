import { useEffect, useRef, useState } from "react";
import { ReserveGauge, Sec, VialMark } from "../components/Calibre";
import { DoseDial } from "../components/DoseDial";
import { Icon } from "../components/Icon";
import { PlusMark } from "../components/PlusMark";
import { ThemeSwitch } from "../components/ThemeSwitch";
import { backupIsDue, countRecords } from "../lib/backup";
import { currentData, useLastBackupAt } from "../lib/backupDevice";
import { addDays, formatDateKey, localDateKey } from "../lib/dates";
import { doses, useDoseLog } from "../lib/doseLog";
import { focusOn } from "../lib/focus";
import { isNative } from "../lib/platform";
import { SUPPORT_URL } from "../lib/site";
import { href, navigate } from "../lib/router";
import { dueDay, formatTime, isDueOn, lateFromYesterday, nextDue, takenOn, useSchedules, type Schedule } from "../lib/schedules";
import { hasUnsaved, hideUnreadable, unreadableCopy, useUnreadable } from "../lib/store";
import { saveFile } from "../lib/files";
import { doseStreak, weekProgress } from "../lib/streak";
import { defaultVialFor, runOutDates, useVials, vialStatus, vials } from "../lib/vials";
import { vialAlert } from "./VialsPage";
import { tapFeedback } from "../lib/haptics";

const UPCOMING_DAYS = 6;

interface UpcomingDays {
  from: string;
  to: string;
  items: Schedule[];
}

/** The next few days with something due. Neighbouring days with exactly the same doses are shown once, as a range. */
function upcomingDays(all: Schedule[], today: string): UpcomingDays[] {
  const out: UpcomingDays[] = [];
  for (let i = 1; i <= UPCOMING_DAYS; i++) {
    const day = addDays(today, i);
    const items = all.filter((s) => isDueOn(s, day)).sort((a, b) => a.time.localeCompare(b.time));
    if (items.length === 0) continue;
    const last = out[out.length - 1];
    const same = last && last.to === addDays(day, -1) && last.items.map((s) => s.id).join() === items.map((s) => s.id).join();
    if (same) last.to = day;
    else out.push({ from: day, to: day, items });
  }
  return out;
}

const dayName = (day: string) => formatDateKey(day, { weekday: "short", month: "short", day: "numeric" });

export function HomePage() {
  const entries = useDoseLog();
  const allSchedules = useSchedules();
  const allVials = useVials();
  const today = localDateKey();
  // Re-render twice a minute so the "next dose" countdown stays current.
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  const dueToday = allSchedules.filter((s) => isDueOn(s, today)).sort((a, b) => a.time.localeCompare(b.time));
  const upcoming = upcomingDays(allSchedules, today);
  // With nothing due today, say when the next dose is.
  const [ahead] = (dueToday.length ? [] : allSchedules)
    .flatMap((s) => {
      const day = nextDue(s, entries, today, allSchedules);
      return day ? [{ s, day }] : [];
    })
    .sort((a, b) => `${a.day} ${a.s.time}`.localeCompare(`${b.day} ${b.s.time}`));
  const alerts = allVials
    .filter((v) => !v.finished)
    .map((v) => ({ vial: v, alert: vialAlert(vialStatus(v, entries, today)) }))
    .filter((a) => a.alert);
  const runOuts = runOutDates(allVials, allSchedules, entries, today);
  const gauges = allVials
    .filter((v) => !v.finished)
    .map((vial) => {
      const status = vialStatus(vial, entries, today);
      return { vial, status, runsOut: runOuts.get(vial.id) };
    });
  const lowest = [...gauges].sort((a, b) => a.status.remainingFraction - b.status.remainingFraction)[0];
  const last = entries[0];
  const lastBackupAt = useLastBackupAt();
  const unreadable = useUnreadable();
  const showBackupNudge = backupIsDue(lastBackupAt, countRecords(currentData()) > 0, today);

  // A tap on Log is easy to do by accident, so offer to take it back for a few seconds.
  const [justLogged, setJustLogged] = useState<{ id: string; name: string; row: string; byKeyboard: boolean } | null>(null);
  const undo = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!justLogged) return;
    // The Log button has gone, so the keyboard moves to Undo, which then waits until it's left.
    if (justLogged.byKeyboard) return undo.current?.focus();
    const id = window.setTimeout(() => setJustLogged(null), 7000);
    return () => clearTimeout(id);
  }, [justLogged]);

  const markTaken = (s: Schedule, day: string, byKeyboard: boolean) => {
    const now = new Date();
    const vial = defaultVialFor(vials.get(), s.peptideName, doses.get());
    if (s.unit === "units" && !vial) return navigate("tracker", { schedule: s.id, due: day });
    const added = doses.add({
      peptideId: s.peptideId,
      peptideName: s.peptideName,
      amount: s.amount,
      unit: s.unit,
      takenAt: now.toISOString(),
      tzOffset: now.getTimezoneOffset(),
      vialId: vial?.id,
      scheduleId: s.id,
      dueOn: dueDay(s, day, now),
    });
    if (hasUnsaved()) return; // the warning at the top says so
    tapFeedback("success");
    setJustLogged({ id: added.id, name: s.peptideName, row: `${day} ${s.id}`, byKeyboard });
  };

  const todayItems = dueToday.map((s) => ({ s, taken: takenOn(s, entries, today, allSchedules) }));
  const pending = todayItems.filter((t) => !t.taken);
  // Just after midnight, last night's dose can still be logged for last night.
  const late = lateFromYesterday(allSchedules, entries);
  const rows = [
    ...late.map((s) => ({ s, taken: undefined, day: addDays(today, -1), index: undefined })),
    ...todayItems.map((t, i) => ({ ...t, day: today, index: i + 1 })),
  ];
  const nowDate = new Date();
  const nowHour = nowDate.getHours() + nowDate.getMinutes() / 60;
  const hourOf = (s: Schedule) => Number(s.time.slice(0, 2)) + Number(s.time.slice(3, 5)) / 60;
  let nextTone = "idle";
  let nextText = ahead ? `Next · ${ahead.s.peptideName} · ${ahead.day === addDays(today, 1) ? "tomorrow" : dayName(ahead.day)}` : "Nothing scheduled today";
  if (late.length > 0) {
    nextTone = "due";
    nextText = `Not logged · ${late[0].peptideName} · ${formatTime(late[0].time)} yesterday`;
  } else if (todayItems.length > 0 && pending.length === 0) {
    nextTone = "ok";
    nextText = "All doses logged today";
  } else if (pending.length > 0) {
    const next = pending[0].s;
    const mins = Math.round((hourOf(next) - nowHour) * 60);
    nextTone = "due";
    nextText =
      mins > 0
        ? `Next · ${next.peptideName} · in ${mins >= 60 ? `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, "0")} m` : `${mins} min`}`
        : `Due · ${next.peptideName} · since ${formatTime(next.time)}`;
  }
  const week = weekProgress(allSchedules, entries, today);

  return (
    <div className="page home">
      <header className="cal-top">
        <h1 className="brand">
          <VialMark />
          <span>Fiala</span>
        </h1>
        <div className="date-window" role="img" aria-label={nowDate.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}>
          <span>{nowDate.toLocaleDateString(undefined, { weekday: "short" })}</span>
          <b>{String(nowDate.getDate()).padStart(2, "0")}</b>
        </div>
      </header>

      <DoseDial
        doses={todayItems.map(({ s, taken }) => ({ hour: hourOf(s), taken: !!taken }))}
        reserve={
          lowest
            ? {
                fraction: lowest.status.remainingFraction,
                text: lowest.status.dosesLeft !== undefined ? `${lowest.status.dosesLeft} LEFT` : `${Math.round(lowest.status.remainingFraction * 100)}% LEFT`,
              }
            : undefined
        }
        week={week.days}
        todayIndex={week.todayIndex}
        streak={doseStreak(allSchedules, entries)}
      />
      <p className={`dial-next ${nextTone}`}>
        <i aria-hidden />
        <span className="cal-label b">{nextText}</span>
      </p>

      <Sec title="Today's doses">
        {rows.length === 0 ? (
          <p className="cal-empty">
            {ahead ? (
              <>
                Nothing due today. Next is {ahead.s.peptideName}, {ahead.s.amount} {ahead.s.unit}, {ahead.day === addDays(today, 1) ? "tomorrow" : `on ${dayName(ahead.day)}`} at {formatTime(ahead.s.time)}.
              </>
            ) : allSchedules.length > 0 ? (
              <>
                Nothing coming up. Your <a href={href("tracker/schedules")}>schedules</a> are paused or have ended.
              </>
            ) : (
              <>
                Nothing scheduled today. <a href={href("tracker/schedules")}>Set up a schedule</a> to see your doses here.
              </>
            )}
          </p>
        ) : (
          <ul className="dose-list">
            {rows.map(({ s, taken, day, index }) => (
              <li key={`${day} ${s.id}`} className={taken ? "dose-row done" : "dose-row"}>
                <span className="dose-idx" aria-hidden>
                  {index ?? "–"}
                </span>
                {taken ? (
                  <span className="dose-main">
                    <strong>{s.peptideName}</strong>
                    <span>
                      {s.amount} {s.unit} · {formatTime(s.time)}
                    </span>
                  </span>
                ) : (
                  <a className="dose-main" href={href("tracker", { schedule: s.id, due: day })}>
                    <strong>{s.peptideName}</strong>
                    <span>
                      {s.amount} {s.unit} · {formatTime(s.time)}
                      {!index && " yesterday"}
                    </span>
                    <span className="sr-only">Log with details</span>
                  </a>
                )}
                {taken ? (
                  <span className="dose-took" aria-label={`Taken at ${new Date(taken.takenAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`}>
                    <Icon name="check" />
                    <b>{new Date(taken.takenAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</b>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="pusher"
                    data-row={`${day} ${s.id}`}
                    onClick={(e) => markTaken(s, day, e.detail === 0)}
                    aria-label={`Log ${s.peptideName}, ${s.amount} ${s.unit}${index ? "" : ", for yesterday"}`}
                  >
                    Log
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Sec>

      {gauges.length > 0 && (
        <Sec
          title="Vial reserve"
          right={
            <a className="cal-label" href={href("tracker/vials")}>
              {gauges.length} active
            </a>
          }
        >
          <div className="reserve-grid">
            {gauges.map(({ vial, status, runsOut }) => {
              const d = status.daysUntilDiscard;
              return (
                <a key={vial.id} className="reserve" href={href("tracker/vials")}>
                  <ReserveGauge fraction={status.remainingFraction} low={status.low || status.empty} />
                  <strong>{vial.peptideName}</strong>
                  <span className="reserve-num">
                    {status.dosesLeft !== undefined && status.dosesTotal ? (
                      <>
                        {status.dosesLeft}
                        <i> / {status.dosesTotal}</i>
                      </>
                    ) : (
                      <>
                        {Math.round(status.remainingFraction * 100)}
                        <i>%</i>
                      </>
                    )}
                  </span>
                  <span className={d <= 3 ? "cal-label warn" : "cal-label"}>{d < 0 ? "Past discard" : d === 0 ? "Discard today" : `Discard · ${d}\u00a0d`}</span>
                  {runsOut && <span className="cal-label">Out · {formatDateKey(runsOut, { month: "short", day: "numeric" })}</span>}
                </a>
              );
            })}
          </div>
        </Sec>
      )}

      {alerts.length > 0 && (
        <Sec title="Needs attention">
          <ul className="list">
            {alerts.map(({ vial, alert }) => (
              <li key={vial.id}>
                <a className={`alert ${alert!.tone} link-alert`} href={href("tracker/vials")}>
                  <strong>{vial.peptideName}</strong> ({vial.vialMg} mg, mixed {formatDateKey(vial.mixedOn)}): {alert!.text}
                </a>
              </li>
            ))}
          </ul>
        </Sec>
      )}

      {unreadable && (
        <div className="alert warn" role="status">
          <strong>Some of your saved records couldn't be read.</strong> Fiala is showing everything it could, and has kept a copy of the damaged data.
          If anything is missing, restore your last backup.
          <div className="alert-tools">
            <a className="pusher" href={href("backup")}>
              Backup &amp; restore
            </a>
            <button type="button" className="pusher" onClick={() => void saveFile("fiala-damaged-data.txt", unreadableCopy(), "text/plain", { title: "Fiala damaged data" }).catch(() => {})}>
              Save the copy
            </button>
            <button type="button" className="pusher" onClick={hideUnreadable}>
              Hide
            </button>
          </div>
        </div>
      )}

      {showBackupNudge && (
        <a className="alert warn link-alert" href={href("backup")}>
          <strong>{lastBackupAt ? "It's been a while since your last backup." : "Your log isn't backed up yet."}</strong> Your
          data lives only on this phone. Tap to save a backup.
        </a>
      )}

      {upcoming.length > 0 && (
        <Sec title="Coming up">
          <dl className="spec stacked">
            {upcoming.map(({ from, to, items }) => (
              <div key={from}>
                <dt>{from === to ? dayName(from) : `${dayName(from)} – ${dayName(to)}`}</dt>
                <dd>
                  {items.map((s) => (
                    <span key={s.id}>
                      {s.peptideName} {s.amount} {s.unit} · {formatTime(s.time)}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </Sec>
      )}

      {last && (
        <Sec title="Last dose">
          <dl className="spec names">
            <div>
              <dt>{last.peptideName}</dt>
              <dd>
                {last.amount} {last.unit} · {new Date(last.takenAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              </dd>
            </div>
          </dl>
        </Sec>
      )}

      <Sec title="Appearance">
        <ThemeSwitch wide />
      </Sec>

      <div className="home-links">
        <a href={href("settings")}>Settings</a>
        <a href={href("backup")}>Backup &amp; restore</a>
        <a href="support.html">Help &amp; support</a>
        {__PLUS__ && <a href={href("plus")}>Fiala Plus <PlusMark /></a>}
        <a href="privacy.html">Privacy</a>
        {/* Tip jar on the website only: app stores require their own payment systems for tips. */}
        {__FULL__ && SUPPORT_URL && !isNative && (
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
            Support Fiala ♥
          </a>
        )}
      </div>

      {/* Always on the page, so screen readers announce what appears in it. */}
      <div role="status" className="slot">
        {justLogged && (
          <div className="toast">
            <span id="just-logged">
              <strong>{justLogged.name}</strong> logged
            </span>
            <button
              type="button"
              className="pusher"
              ref={undo}
              aria-describedby="just-logged"
              onBlur={() => justLogged.byKeyboard && document.hasFocus() && setJustLogged(null)}
              onClick={() => {
                const { id, row, byKeyboard } = justLogged;
                doses.remove(id);
                setJustLogged(null);
                if (byKeyboard) requestAnimationFrame(() => focusOn(document.querySelector(`[data-row="${CSS.escape(row)}"]`)));
              }}
            >
              Undo
            </button>
          </div>
        )}
      </div>

      <p className="cal-note">
        <strong>Important.</strong> Fiala is for education and personal record-keeping only and is not medical advice. Many
        peptides sold online are not approved for human use and may be impure or mislabelled. Always talk to a qualified
        healthcare professional before using any peptide, and double-check every calculation before you inject.
      </p>
    </div>
  );
}
