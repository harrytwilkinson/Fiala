import { describe, expect, it } from "vitest";
import type { DoseEntry } from "./doseLog";
import { describeFrequency, dueDay, isDueOn, lateFromYesterday, nextDue, paused, resumed, takenOn, toIcs, type Schedule } from "./schedules";

const base: Schedule = {
  id: "s1",
  peptideId: "bpc-157",
  peptideName: "BPC-157",
  amount: 250,
  unit: "mcg",
  frequency: { kind: "weekly", days: [1, 4] }, // Mon, Thu
  time: "08:30",
  startDate: "2026-10-05", // a Monday
  active: true,
};

describe("isDueOn", () => {
  it("handles weekly schedules", () => {
    expect(isDueOn(base, "2026-10-05")).toBe(true); // Mon
    expect(isDueOn(base, "2026-10-06")).toBe(false); // Tue
    expect(isDueOn(base, "2026-10-08")).toBe(true); // Thu
  });

  it("handles every-N-days schedules", () => {
    const s: Schedule = { ...base, frequency: { kind: "interval", everyDays: 3 } };
    expect(isDueOn(s, "2026-10-05")).toBe(true);
    expect(isDueOn(s, "2026-10-06")).toBe(false);
    expect(isDueOn(s, "2026-10-08")).toBe(true);
    // across a month boundary and the DST change in many zones
    expect(isDueOn(s, "2026-11-01")).toBe(true); // 27 days later
  });

  it("respects start, end and paused", () => {
    expect(isDueOn(base, "2026-09-28")).toBe(false); // Monday before start
    expect(isDueOn({ ...base, endDate: "2026-10-07" }, "2026-10-08")).toBe(false);
    expect(isDueOn({ ...base, endDate: "2026-10-08" }, "2026-10-08")).toBe(true);
    expect(isDueOn({ ...base, active: false }, "2026-10-05")).toBe(false);
  });
});

describe("takenOn", () => {
  it("finds a dose logged against the schedule on that local day", () => {
    const local = new Date(2026, 9, 5, 9, 0).toISOString();
    const entries: DoseEntry[] = [{ id: "d1", peptideId: "bpc-157", peptideName: "BPC-157", amount: 250, unit: "mcg", takenAt: local, scheduleId: "s1" }];
    expect(takenOn(base, entries, "2026-10-05", [base])?.id).toBe("d1");
    expect(takenOn(base, entries, "2026-10-08", [base])).toBeUndefined();
  });

  const at = (id: string, hour: number, extra: Partial<DoseEntry> = {}): DoseEntry => ({
    id,
    peptideId: "bpc-157",
    peptideName: "BPC-157",
    amount: 250,
    unit: "mcg",
    takenAt: new Date(2026, 9, 5, hour, 0).toISOString(),
    ...extra,
  });
  const evening: Schedule = { ...base, id: "s2", time: "20:00" };
  const both = [base, evening];
  const day = "2026-10-05";

  it("counts a dose logged without going through the schedule, so it isn't still shown as due", () => {
    expect(takenOn(base, [at("free", 11)], day, [base])?.id).toBe("free");
    expect(takenOn(base, [at("other", 11, { peptideName: "TB-500", peptideId: "tb-500" })], day, [base])).toBeUndefined();
  });

  it("ticks off only one of two schedules for one dose: the nearest in time", () => {
    expect(takenOn(base, [at("am", 9)], day, both)?.id).toBe("am");
    expect(takenOn(evening, [at("am", 9)], day, both)).toBeUndefined();
    expect(takenOn(evening, [at("pm", 19)], day, both)?.id).toBe("pm");
    expect(takenOn(base, [at("pm", 19)], day, both)).toBeUndefined();
  });

  it("matches two doses to two schedules, whatever order they were logged in", () => {
    for (const log of [[at("pm", 21), at("am", 7)], [at("am", 7), at("pm", 21)]]) {
      expect(takenOn(base, log, day, both)?.id).toBe("am");
      expect(takenOn(evening, log, day, both)?.id).toBe("pm");
    }
  });

  it("keeps a dose with the schedule it was logged for, even nearer another one's time", () => {
    const am: Schedule = { ...base, id: "am", frequency: { kind: "interval", everyDays: 1 }, time: "08:00" };
    const pm: Schedule = { ...am, id: "pm", time: "20:00" };
    const early = { id: "e", peptideId: "bpc-157", peptideName: "BPC-157", amount: 250, unit: "mcg" as const, takenAt: new Date(2026, 9, 6, 9).toISOString(), scheduleId: "pm" };
    expect(takenOn(am, [early], "2026-10-06", [am, pm])).toBeUndefined();
    expect(takenOn(pm, [early], "2026-10-06", [am, pm])).toBe(early);
  });
  it("never takes a dose already linked to another schedule, but reuses one whose schedule is gone", () => {
    expect(takenOn(evening, [at("am", 9, { scheduleId: "s1" })], day, both)).toBeUndefined();
    expect(takenOn(evening, [at("am", 9, { scheduleId: "deleted" })], day, [evening])?.id).toBe("am");
  });
});

describe("doses around midnight", () => {
  const daily = { kind: "interval", everyDays: 1 } as const;
  const night: Schedule = { ...base, id: "n", frequency: daily, time: "23:30", startDate: "2026-10-01" };
  const dose = (id: string, day: number, hour: number, minute: number, extra: Partial<DoseEntry> = {}): DoseEntry => ({
    id,
    peptideId: "bpc-157",
    peptideName: "BPC-157",
    amount: 250,
    unit: "mcg",
    takenAt: new Date(2026, 9, day, hour, minute).toISOString(),
    ...extra,
  });
  const covers = (s: Schedule, log: DoseEntry[], day: string, all = [s]) => takenOn(s, log, day, all)?.id;

  it("counts an 11:30 PM dose logged at 12:10 AM for the night before, and still shows the next one as due", () => {
    for (const link of [{}, { scheduleId: "n" }]) {
      const log = [dose("late", 6, 0, 10, link)];
      expect(covers(night, log, "2026-10-05")).toBe("late");
      expect(covers(night, log, "2026-10-06")).toBeUndefined();
      const both = [dose("next", 6, 23, 35, link), ...log];
      expect(covers(night, both, "2026-10-05")).toBe("late");
      expect(covers(night, both, "2026-10-06")).toBe("next");
    }
  });

  it("counts it for the night before even when nothing is due the next day", () => {
    const every2: Schedule = { ...night, frequency: { kind: "interval", everyDays: 2 }, startDate: "2026-10-05" };
    expect(covers(every2, [dose("late", 6, 0, 10)], "2026-10-05")).toBe("late");
  });

  it("counts a second dose after midnight for the new day, so it never looks as if none was taken", () => {
    const log = [dose("second", 6, 0, 10), dose("first", 5, 23, 20)];
    expect(covers(night, log, "2026-10-05")).toBe("first");
    expect(covers(night, log, "2026-10-06")).toBe("second");
  });

  it("only reaches back six hours", () => {
    expect(covers(night, [dose("d", 6, 5, 30)], "2026-10-05")).toBe("d");
    expect(covers(night, [dose("d", 6, 5, 31)], "2026-10-05")).toBeUndefined();
    expect(covers(night, [dose("d", 6, 5, 31)], "2026-10-06")).toBe("d");
  });

  it("counts a dose just before midnight for one due just after", () => {
    const early: Schedule = { ...night, time: "00:30" };
    expect(covers(early, [dose("d", 5, 23, 50)], "2026-10-06")).toBe("d");
    expect(covers(early, [dose("d", 5, 21, 0)], "2026-10-06")).toBeUndefined();
    expect(covers(early, [dose("d", 5, 21, 0)], "2026-10-05")).toBe("d");
  });

  it("goes by the day it was logged for on Today, whatever the time", () => {
    const early: Schedule = { ...night, time: "00:30" };
    const log = [dose("d", 5, 23, 0, { scheduleId: "n", dueOn: "2026-10-05" })];
    expect(covers(early, log, "2026-10-05")).toBe("d");
    expect(covers(early, log, "2026-10-06")).toBeUndefined();
  });

  it("offers last night's dose for six hours after its time, until it's logged", () => {
    const at = (h: number, m: number) => new Date(2026, 9, 6, h, m);
    expect(lateFromYesterday([night], [], at(0, 10))).toEqual([night]);
    expect(lateFromYesterday([night], [], at(5, 30))).toEqual([night]);
    expect(lateFromYesterday([night], [], at(5, 31))).toEqual([]);
    expect(lateFromYesterday([night], [dose("d", 6, 0, 5)], at(0, 10))).toEqual([]);
    expect(lateFromYesterday([{ ...night, time: "08:00" }], [], at(0, 10))).toEqual([]);
  });

  it("ignores the day on a screen left open, so today's dose can't be recorded as an old one", () => {
    const now = new Date(2026, 9, 6, 9, 0);
    expect(dueDay(night, "2026-10-06", now)).toBe("2026-10-06");
    expect(dueDay(night, "2026-10-05", now)).toBeUndefined();
    expect(dueDay(night, "2026-10-05", new Date(2026, 9, 6, 1, 0))).toBe("2026-10-05");
    expect(dueDay(night, "2026-10-01", now)).toBeUndefined();
    expect(dueDay(night, undefined, now)).toBeUndefined();
  });

  it("keeps a dose on the day it was taken after travelling", () => {
    const morning: Schedule = { ...night, time: "08:00" };
    // 07:30 in London (UTC+1, offset -60), whatever time zone the phone is in now.
    const london: DoseEntry = { ...dose("l", 5, 0, 0), takenAt: "2026-10-05T06:30:00.000Z", tzOffset: -60 };
    expect(covers(morning, [london], "2026-10-05")).toBe("l");
    // 23:00 in Los Angeles (UTC-7) is already the next day in London.
    const la: DoseEntry = { ...london, id: "la", takenAt: "2026-10-06T06:00:00.000Z", tzOffset: 420 };
    expect(covers({ ...night, time: "22:00" }, [la], "2026-10-05")).toBe("la");
  });

  it("never lets one dose cover two scheduled doses", () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let run = 0; run < 200; run++) {
      const all = ["a", "b", "c"].map((id): Schedule => ({ ...night, id, time: `${String(rnd(24)).padStart(2, "0")}:${rnd(2) ? "30" : "00"}`, frequency: { kind: "interval", everyDays: 1 + rnd(3) } }));
      const log = Array.from({ length: 12 }, (_, i) => dose(`d${i}`, 2 + rnd(6), rnd(24), rnd(60), rnd(3) ? {} : { scheduleId: "abc"[rnd(3)] }));
      const found = all.flatMap((s) => Array.from({ length: 9 }, (_, i) => covers(s, log, `2026-10-0${i + 1}`, all))).filter(Boolean);
      expect(new Set(found).size).toBe(found.length);
    }
  });
});

describe("pausing", () => {
  const daily: Schedule = { ...base, frequency: { kind: "interval", everyDays: 1 }, startDate: "2026-10-01" };
  const dose = (day: number): DoseEntry => ({ id: `d${day}`, peptideId: null, peptideName: "BPC-157", amount: 250, unit: "mcg", takenAt: new Date(2026, 9, day, 9).toISOString(), scheduleId: "s1" });

  it("leaves the paused days out, and keeps the days before and after", () => {
    const held = { ...daily, ...paused(daily, "2026-10-11", false) };
    expect(held.active).toBe(false);
    expect(isDueOn(held, "2026-10-10")).toBe(true);
    expect(isDueOn(held, "2026-10-11")).toBe(false);
    expect(isDueOn(held, "2026-12-01")).toBe(false);
    const again = { ...held, ...resumed(held, "2026-10-25", []) };
    expect(again.pauses).toEqual([{ from: "2026-10-11", to: "2026-10-24" }]);
    expect(isDueOn(again, "2026-10-24")).toBe(false);
    expect(isDueOn(again, "2026-10-25")).toBe(true);
  });

  it("still counts today's dose if it was taken before pausing", () => {
    const held = { ...daily, ...paused(daily, "2026-10-11", true) };
    expect(isDueOn(held, "2026-10-11")).toBe(true);
    expect(isDueOn(held, "2026-10-12")).toBe(false);
  });

  it("leaves nothing behind when it's paused and resumed on the same day", () => {
    for (const taken of [true, false]) {
      const held = { ...daily, ...paused(daily, "2026-10-11", taken) };
      expect(resumed(held, "2026-10-11", [])).toEqual({ active: true, pauses: [] });
    }
  });

  it("copes with a pause from before the days were recorded", () => {
    const old = { ...daily, active: false };
    expect(isDueOn(old, "2026-10-05")).toBe(false);
    expect(resumed(old, "2026-10-25", [dose(10), dose(9)]).pauses).toEqual([{ from: "2026-10-11", to: "2026-10-24" }]);
    expect(resumed(old, "2026-10-25", []).pauses).toEqual([{ from: "2026-10-01", to: "2026-10-24" }]);
  });
});

describe("nextDue", () => {
  const monthly: Schedule = { id: "n", peptideId: null, peptideName: "Test", amount: 1, unit: "mg", frequency: { kind: "interval", everyDays: 90 }, time: "08:00", startDate: "2026-10-01", active: true };
  it("looks past a dose already logged, and far enough for rare ones", () => {
    expect(nextDue(monthly, [], "2026-10-01", [monthly])).toBe("2026-10-01");
    const taken = { id: "d", peptideId: null, peptideName: "Test", amount: 1, unit: "mg" as const, takenAt: new Date(2026, 9, 1, 8).toISOString(), scheduleId: "n" };
    expect(nextDue(monthly, [taken], "2026-10-01", [monthly])).toBe("2026-12-30");
  });
  it("is nothing once it has ended or been paused", () => {
    expect(nextDue({ ...monthly, endDate: "2026-10-31" }, [], "2026-10-02", [])).toBeUndefined();
    expect(nextDue({ ...monthly, active: false }, [], "2026-10-02", [])).toBeUndefined();
  });
});

describe("describeFrequency", () => {
  it("summarises frequencies", () => {
    expect(describeFrequency({ kind: "weekly", days: [4, 1] })).toBe("Mon, Thu");
    expect(describeFrequency({ kind: "weekly", days: [1, 2, 3, 4, 5] })).toBe("Weekdays");
    expect(describeFrequency({ kind: "weekly", days: [0, 1, 2, 3, 4, 5, 6] })).toBe("Every day");
    expect(describeFrequency({ kind: "interval", everyDays: 1 })).toBe("Every day");
    expect(describeFrequency({ kind: "interval", everyDays: 3 })).toBe("Every 3 days");
  });
});

describe("toIcs", () => {
  it("produces a recurring event with a reminder", () => {
    const ics = toIcs({ ...base, endDate: "2026-12-31" }, new Date("2026-10-05T12:00:00Z"));
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("DTSTART:20261005T083000\r\n");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO,TH;UNTIL=20261231T235959\r\n");
    expect(ics).toContain("SUMMARY:BPC-157 – 250 mcg\r\n");
    expect(ics).toContain("BEGIN:VALARM");
    expect(ics).toContain("TRIGGER:PT0M\r\n"); // at the time itself
    const everyDay = toIcs({ ...base, frequency: { kind: "weekly", days: [0, 1, 2, 3, 4, 5, 6] } });
    expect(everyDay).toContain("BYDAY=SU,MO,TU,WE,TH,FR,SA\r\n");
    expect(ics).toContain("DTSTAMP:20261005T120000Z");
  });

  it("starts on the first day a dose is due, not on a start date in between", () => {
    const start = (s: Schedule) => /DTSTART:(\d+)T/.exec(toIcs(s))![1];
    expect(start({ ...base, startDate: "2026-10-07" })).toBe("20261008"); // Wed start, Mon and Thu doses
    expect(start({ ...base, startDate: "2026-12-29" })).toBe("20261231");
    expect(start({ ...base, frequency: { kind: "interval", everyDays: 3 }, startDate: "2026-10-07" })).toBe("20261007");
  });

  it("uses a daily interval rule and escapes and folds long text", () => {
    const ics = toIcs({ ...base, frequency: { kind: "interval", everyDays: 2 }, notes: "Rotate sites; take with water, ".repeat(5) });
    expect(ics).toContain("RRULE:FREQ=DAILY;INTERVAL=2\r\n");
    expect(ics).toContain("\\;");
    expect(ics).toContain("\\,");
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});
