import { daysBetween, localDateKey } from "./dates";
import type { DoseEntry, DoseUnit } from "./doseLog";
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
  notes?: string;
}

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ICS_DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

export const schedules = createCollection<Schedule>(
  "fiala:schedules:v1",
  (items) => [...items].sort((a, b) => Number(b.active) - Number(a.active) || a.time.localeCompare(b.time)),
  "peptide-compass:schedules:v1",
);

export const useSchedules = () => schedules.use();

export function isDueOn(schedule: Schedule, dateKey: string): boolean {
  if (!schedule.active) return false;
  const sinceStart = daysBetween(schedule.startDate, dateKey);
  if (sinceStart < 0) return false;
  if (schedule.endDate && daysBetween(dateKey, schedule.endDate) < 0) return false;

  const { frequency } = schedule;
  if (frequency.kind === "weekly") {
    const [y, m, d] = dateKey.split("-").map(Number);
    return frequency.days.includes(new Date(y, m - 1, d).getDay());
  }
  return frequency.everyDays > 0 && sinceStart % frequency.everyDays === 0;
}

// Each log is a new array when it changes, so its days can be sorted out once and reused.
const dayIndex = new WeakMap<DoseEntry[], Map<string, DoseEntry[]>>();

function dosesOn(entries: DoseEntry[], dateKey: string): DoseEntry[] {
  let days = dayIndex.get(entries);
  if (!days) {
    days = new Map();
    for (const e of entries) {
      const day = localDateKey(new Date(e.takenAt));
      const list = days.get(day);
      if (list) list.push(e);
      else days.set(day, [e]);
    }
    dayIndex.set(entries, days);
  }
  return days.get(dateKey) ?? [];
}

const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * The dose that covers this schedule on a day. A dose logged for the schedule counts first. One logged any other
 * way (the dose log, the converter) also counts, or Today would still call it due and invite a second injection.
 * Each dose covers one schedule only, the one nearest in time, so a morning dose never ticks off the evening's.
 */
export function takenOn(schedule: Schedule, entries: DoseEntry[], dateKey: string, all: Schedule[]): DoseEntry | undefined {
  const day = dosesOn(entries, dateKey);
  const linked = day.find((e) => e.scheduleId === schedule.id);
  if (linked) return linked;

  const own = day.filter((e) => e.peptideName === schedule.peptideName);
  // A dose linked to a schedule that has since been deleted is free to count for another.
  const free = own.filter((e) => !e.scheduleId || !all.some((s) => s.id === e.scheduleId));
  if (free.length === 0) return undefined;
  const open = all.filter((s) => s.peptideName === schedule.peptideName && isDueOn(s, dateKey) && !day.some((e) => e.scheduleId === s.id));
  const pairs = open
    .flatMap((s) => free.map((e) => ({ s, e, gap: Math.abs(minutesOf(s.time) - minutesOfDay(e.takenAt)) })))
    .sort((a, b) => a.gap - b.gap || a.s.time.localeCompare(b.s.time) || a.e.takenAt.localeCompare(b.e.takenAt));
  const covered = new Map<string, DoseEntry>();
  const used = new Set<DoseEntry>();
  for (const { s, e } of pairs) {
    if (covered.has(s.id) || used.has(e)) continue;
    covered.set(s.id, e);
    used.add(e);
  }
  return covered.get(schedule.id);
}

function minutesOfDay(iso: string): number {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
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

/**
 * iCalendar file for a schedule. Importing it into the phone's calendar gives
 * real, recurring reminders that fire even when the app is closed — no server
 * or push notifications needed.
 */
export function toIcs(schedule: Schedule, now = new Date()): string {
  const [hh, mm] = schedule.time.split(":");
  const date = schedule.startDate.replace(/-/g, "");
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
    `UID:${schedule.id}@fiala`,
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
