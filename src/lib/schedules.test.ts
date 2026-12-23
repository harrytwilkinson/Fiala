import { describe, expect, it } from "vitest";
import type { DoseEntry } from "./doseLog";
import { describeFrequency, isDueOn, takenOn, toIcs, type Schedule } from "./schedules";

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

  it("never takes a dose already linked to another schedule, but reuses one whose schedule is gone", () => {
    expect(takenOn(evening, [at("am", 9, { scheduleId: "s1" })], day, both)).toBeUndefined();
    expect(takenOn(evening, [at("am", 9, { scheduleId: "deleted" })], day, [evening])?.id).toBe("am");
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
    expect(ics).toContain("DTSTAMP:20261005T120000Z");
  });

  it("uses a daily interval rule and escapes and folds long text", () => {
    const ics = toIcs({ ...base, frequency: { kind: "interval", everyDays: 2 }, notes: "Rotate sites; take with water, ".repeat(5) });
    expect(ics).toContain("RRULE:FREQ=DAILY;INTERVAL=2\r\n");
    expect(ics).toContain("\\;");
    expect(ics).toContain("\\,");
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});
