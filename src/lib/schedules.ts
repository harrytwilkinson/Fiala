import { addDays, daysBetween, localDateKey, parseDateKey } from "./dates";
import { wallClock, type DoseEntry, type DoseUnit } from "./doseLog";
import { isSchedule } from "./backup";
import { createCollection } from "./store";

export type Frequency =
  | { kind: "weekly"; /** 0 = Sunday … 6 = Saturday */ days: number[] }
  | { kind: "interval"; everyDays: number };

export interface Schedule {
  id: string;
  peptideId: string | null;
  peptideName: string;
  amount: number;
  unit: DoseUnit;
  frequency: Frequency;
  /** "HH:MM", local time. */
  time: string;
  /** Local date the schedule starts ("YYYY-MM-DD"); interval schedules count from here. */
  startDate: string;
  /** Optional last day, inclusive. */
  endDate?: string;
  active: boolean;
  /** Days on hold, so they never count as missed. Added later: older pauses weren't recorded. */
  pauses?: Pause[];
  notes?: string;
}

/** Both days included; no `to` while it's still paused. */
export interface Pause {
  from: string;
  to?: string;
}

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ICS_DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

export const schedules = createCollection<Schedule>(
  "fiala:schedules:v1",
  (items) => [...items].sort((a, b) => Number(b.active) - Number(a.active) || a.time.localeCompare(b.time)),
  "peptide-compass:schedules:v1",
  isSchedule,
);

export const useSchedules = () => schedules.use();

/** Whether the schedule had started, hadn't ended and wasn't paused on this day, due or not. */
export function isRunning(schedule: Schedule, dateKey: string): boolean {
  const pauses = schedule.pauses ?? [];
  // Paused before pauses were recorded: which days it ran isn't known, so none count.
  if (!schedule.active && !pauses.some((p) => !p.to)) return false;
  if (pauses.some((p) => dateKey >= p.from && (!p.to || dateKey <= p.to))) return false;
  if (daysBetween(schedule.startDate, dateKey) < 0) return false;
  return !schedule.endDate || daysBetween(dateKey, schedule.endDate) >= 0;
}

export function isDueOn(schedule: Schedule, dateKey: string): boolean {
  if (!isRunning(schedule, dateKey)) return false;
  const { frequency } = schedule;
  if (frequency.kind === "weekly") {
    const [y, m, d] = dateKey.split("-").map(Number);
    return frequency.days.includes(new Date(y, m - 1, d).getDay());
  }
  return frequency.everyDays > 0 && daysBetween(schedule.startDate, dateKey) % frequency.everyDays === 0;
}

/** Pause from today, or from tomorrow if today's dose is already logged. */
export function paused(schedule: Schedule, today: string, takenToday: boolean): Pick<Schedule, "active" | "pauses"> {
  return { active: false, pauses: [...(schedule.pauses ?? []), { from: takenToday ? addDays(today, 1) : today }] };
}

/**
 * Start again from today. A pause from before they were recorded is taken to have begun the day after the
 * last dose (or at the start, with none), rather than calling all those days missed.
 */
export function resumed(schedule: Schedule, today: string, entries: DoseEntry[]): Pick<Schedule, "active" | "pauses"> {
  const pauses = [...(schedule.pauses ?? [])];
  if (!pauses.some((p) => !p.to)) {
    const last = entries.find((e) => e.scheduleId === schedule.id || e.peptideName === schedule.peptideName);
    pauses.push({ from: last ? addDays(wallClock(last).day, 1) : schedule.startDate });
  }
  const yesterday = addDays(today, -1);
  return { active: true, pauses: pauses.map((p) => (p.to ? p : { ...p, to: yesterday })).filter((p) => p.from <= p.to!) };
}

// ---------- Which dose covers which scheduled day ----------

/** A dose can still be last night's this long after its time… */
export const LATE_MINUTES = 6 * 60;
/** …or tomorrow's this long before it, e.g. 23:50 for a dose due at 00:30. */
const EARLY_MINUTES = 2 * 60;
const DAY_MINUTES = 24 * 60;

const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Each scheduled dose (schedule and day) with the logged dose that covers it. */
function coverage(entries: DoseEntry[], all: Schedule[]): Map<string, DoseEntry> {
  const byId = new Map(all.map((s) => [s.id, s]));
  const pairs: { slot: string; e: DoseEntry; rank: number; gap: number; time: string }[] = [];
  for (const e of entries) {
    const linked = e.scheduleId ? byId.get(e.scheduleId) : undefined;
    if (linked && e.dueOn) {
      pairs.push({ slot: slotKey(linked.id, e.dueOn), e, rank: 0, gap: 0, time: linked.time });
      continue;
    }
    const { day, minutes } = wallClock(e);
    if (!day) continue;
    // A dose linked to a schedule that has since been deleted is free to count for another.
    for (const s of linked ? [linked] : all.filter((s) => s.peptideName === e.peptideName)) {
      for (const shift of [-1, 0, 1]) {
        const late = minutes - minutesOf(s.time) - shift * DAY_MINUTES;
        if ((shift === -1 && late > LATE_MINUTES) || (shift === 1 && -late > EARLY_MINUTES)) continue;
        const due = shift === 0 ? day : addDays(day, shift);
        if (isDueOn(s, due)) pairs.push({ slot: slotKey(s.id, due), e, rank: linked ? 1 : 2, gap: Math.abs(late), time: s.time });
      }
    }
  }
  pairs.sort((a, b) => a.rank - b.rank || a.gap - b.gap || a.time.localeCompare(b.time) || a.e.takenAt.localeCompare(b.e.takenAt));
  const covered = new Map<string, DoseEntry>();
  const used = new Set<DoseEntry>();
  for (const { slot, e } of pairs) {
    if (covered.has(slot) || used.has(e)) continue;
    covered.set(slot, e);
    used.add(e);
  }
  return covered;
}

const slotKey = (scheduleId: string, day: string) => `${day} ${scheduleId}`;

// The log and the schedules are new arrays whenever they change, so this is worked out once per change.
const coverageCache = new WeakMap<DoseEntry[], WeakMap<Schedule[], Map<string, DoseEntry>>>();

/**
 * The dose that covers this schedule on a day. A dose logged for the schedule counts first. One logged any other
 * way (the dose log, the converter) also counts, or Today would still call it due and invite a second injection.
 * Each dose covers one scheduled dose only, the one nearest in time: a morning dose never ticks off the evening's,
 * and one taken just after midnight is last night's, not today's.
 */
export function takenOn(schedule: Schedule, entries: DoseEntry[], dateKey: string, all: Schedule[]): DoseEntry | undefined {
  let bySchedules = coverageCache.get(entries);
  if (!bySchedules) coverageCache.set(entries, (bySchedules = new WeakMap()));
  let covered = bySchedules.get(all);
  if (!covered) bySchedules.set(all, (covered = coverage(entries, all)));
  return covered.get(slotKey(schedule.id, dateKey));
}

const minutesNow = (now: Date) => now.getHours() * 60 + now.getMinutes();
/** Could yesterday's dose at this time of day still be taken now? */
const stillYesterdays = (s: Schedule, now: Date) => minutesNow(now) + DAY_MINUTES - minutesOf(s.time) <= LATE_MINUTES;

/**
 * The day a dose being logged now for `day` counts for. Undefined when that day has passed, e.g. on a screen left
 * open overnight: the time it was taken decides instead, or today's dose would still look due after it's logged.
 */
export function dueDay(schedule: Schedule, day: string | undefined, now = new Date()): string | undefined {
  const today = localDateKey(now);
  return day === today || (day === addDays(today, -1) && stillYesterdays(schedule, now)) ? day : undefined;
}

/** Yesterday's doses not logged yet that were due so recently they may still be taken, e.g. an 11:30 PM dose just after midnight. */
export function lateFromYesterday(all: Schedule[], entries: DoseEntry[], now = new Date()): Schedule[] {
  const yesterday = addDays(localDateKey(now), -1);
  return all
    .filter((s) => isDueOn(s, yesterday) && stillYesterdays(s, now) && !takenOn(s, entries, yesterday, all))
    .sort((a, b) => a.time.localeCompare(b.time));
}

/** The next day this schedule is due, from today, skipping any dose already logged. */
export function nextDue(s: Schedule, entries: DoseEntry[], today: string, all: Schedule[]): string | undefined {
  for (let i = 0; i <= 366; i++) {
    const day = addDays(today, i);
    if (isDueOn(s, day) && !(i <= 1 && takenOn(s, entries, day, all))) return day;
  }
  return undefined;
}

export function describeFrequency(f: Frequency): string {
  if (f.kind === "interval") {
    if (f.everyDays === 1) return "Every day";
    return `Every ${f.everyDays} days`;
  }
  if (f.days.length === 7) return "Every day";
  if (f.days.length === 0) return "No days selected";
  const sorted = [...f.days].sort();
  if (sorted.join() === "1,2,3,4,5") return "Weekdays";
  return sorted.map((d) => WEEKDAYS[d]).join(", ");
}

export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** The first day a dose is due, which may be after the start date. */
function firstDueDay({ frequency: f, startDate }: Schedule): string {
  if (f.kind === "interval" || f.days.length === 0) return startDate;
  let day = startDate;
  while (!f.days.includes(parseDateKey(day).getDay())) day = addDays(day, 1);
  return day;
}

/**
 * iCalendar file for a schedule. Importing it into the phone's calendar gives
 * real, recurring reminders that fire even when the app is closed — no server
 * or push notifications needed.
 */
export function toIcs(schedule: Schedule, now = new Date()): string {
  const [hh, mm] = schedule.time.split(":");
  // A repeating event has to start on a day its own rule includes, or some calendars add an extra dose.
  const date = firstDueDay(schedule).replace(/-/g, "");
  // Floating local time (no Z / TZID): fires at the same wall-clock time wherever the user is.
  const dtStart = `${date}T${hh}${mm}00`;
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

  const f = schedule.frequency;
  let rrule = f.kind === "weekly" ? `FREQ=WEEKLY;BYDAY=${[...f.days].sort().map((d) => ICS_DAYS[d]).join(",")}` : `FREQ=DAILY;INTERVAL=${f.everyDays}`;
  if (schedule.endDate) rrule += `;UNTIL=${schedule.endDate.replace(/-/g, "")}T235959`;

  const summary = `${schedule.peptideName} – ${schedule.amount} ${schedule.unit}`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Fiala//Dose schedule//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${escapeIcs(schedule.id)}@fiala`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${dtStart}`,
    "DURATION:PT5M",
    `RRULE:${rrule}`,
    `SUMMARY:${escapeIcs(summary)}`,
    `DESCRIPTION:${escapeIcs(`Scheduled dose from Fiala.${schedule.notes ? ` ${schedule.notes}` : ""}`)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcs(summary)}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}

/** RFC 5545: lines longer than 75 octets are folded with CRLF + space. */
function foldIcsLine(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += ch;
    size += n;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}
