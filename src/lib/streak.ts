import { addDays, localDateKey } from "./dates";
import type { DoseEntry } from "./doseLog";
import { isDueOn, isRunning, lateFromYesterday, takenOn, type Schedule } from "./schedules";

export const LOOK_BACK_DAYS = 366;

/** Share of a day's scheduled doses that were logged; null when nothing was scheduled. */
function dayProgress(schedules: Schedule[], entries: DoseEntry[], day: string): number | null {
  const due = schedules.filter((s) => isDueOn(s, day));
  if (due.length === 0) return null;
  return due.filter((s) => takenOn(s, entries, day, schedules)).length / due.length;
}

/**
 * Days in a row without a missed dose. Days with nothing due count too, so a weekly dose kept to for three weeks is a
 * run of three weeks and not "3 days"; days when nothing was running, such as a pause, don't. A dose that can still be
 * logged (today's, or last night's just after midnight) doesn't break the run, which then ends the day before it.
 */
export function doseStreak(schedules: Schedule[], entries: DoseEntry[], now = new Date()): number {
  const today = localDateKey(now);
  const late = lateFromYesterday(schedules, entries, now);
  let days = 0;
  let streak = 0;
  for (let i = 0; i < LOOK_BACK_DAYS; i++) {
    const day = addDays(today, -i);
    if (!schedules.some((s) => isRunning(s, day))) continue;
    const due = schedules.filter((s) => isDueOn(s, day));
    const open = due.filter((s) => !takenOn(s, entries, day, schedules));
    if (open.length > 0) {
      if (i > 0 && !(i === 1 && open.every((s) => late.includes(s)))) break;
      days = 0;
      continue;
    }
    days++;
    // Up to the first dose of the run, not the days before it.
    if (due.length > 0) streak = days;
  }
  return streak;
}

/** Monday-to-Sunday progress for the week containing `today`; null for days still to come and days with nothing scheduled. */
export function weekProgress(schedules: Schedule[], entries: DoseEntry[], today: string): { days: (number | null)[]; todayIndex: number } {
  const [y, m, d] = today.split("-").map(Number);
  const todayIndex = (new Date(y, m - 1, d).getDay() + 6) % 7;
  return {
    todayIndex,
    days: Array.from({ length: 7 }, (_, i) => (i > todayIndex ? null : dayProgress(schedules, entries, addDays(today, i - todayIndex)))),
  };
}
