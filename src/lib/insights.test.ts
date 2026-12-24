import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import type { DoseEntry } from "./doseLog";
import { adherence, doseChanges, spend } from "./insights";
import type { Schedule } from "./schedules";
import { doseStreak } from "./streak";
import type { Vial } from "./vials";

const dose = (id: string, takenAt: string, amount = 0.5, extra: Partial<DoseEntry> = {}): DoseEntry => ({
  id,
  peptideId: "semaglutide",
  peptideName: "Semaglutide",
  amount,
  unit: "mg",
  takenAt,
  ...extra,
});

const noon = (day: string) => new Date(`${day}T12:00:00`);

describe("adherence", () => {
  // Every Monday from Mon 7 Sep 2026.
  const weekly: Schedule = { id: "s", peptideId: "semaglutide", peptideName: "Semaglutide", amount: 0.5, unit: "mg", frequency: { kind: "weekly", days: [1] }, time: "08:00", startDate: "2026-09-07", active: true };

  it("counts due days, doses logged, misses and the current streak", () => {
    const entries = [dose("d4", "2026-10-05T09:00:00"), dose("d3", "2026-09-28T09:00:00"), dose("d1", "2026-09-07T09:00:00")];
    const a = adherence(weekly, entries, "2026-09-07", "2026-10-05", [weekly], noon("2026-10-06"));
    expect(a.due).toBe(5); // 7, 14, 21, 28 Sep and 5 Oct
    expect(a.taken).toBe(3);
    expect(a.rate).toBeCloseTo(0.6);
    expect(a.streak).toBe(2);
    expect(a.missed).toEqual(["2026-09-21", "2026-09-14"]);
  });

  it("doesn't count today as missed before it's logged", () => {
    const a = adherence(weekly, [], "2026-10-05", "2026-10-05", [weekly], noon("2026-10-05"));
    expect(a.due).toBe(0);
    expect(a.rate).toBeNull();
  });

  it("doesn't call last night's dose missed while it can still be logged", () => {
    const night: Schedule = { ...weekly, time: "23:30", frequency: { kind: "interval", everyDays: 1 }, startDate: "2026-10-01" };
    const entries = ["2026-10-02", "2026-10-01"].map((d) => dose(d, `${d}T23:35:00`));
    const at = (time: string) => adherence(night, entries, "2026-10-01", "2026-10-04", [night], new Date(`2026-10-04T${time}:00`));
    expect(at("00:10")).toMatchObject({ due: 2, streak: 2, missed: [] });
    expect(at("09:00")).toMatchObject({ due: 3, streak: 0, missed: ["2026-10-03"] });
  });

  it("doesn't let one dose a day count for a morning and an evening schedule", () => {
    const morning: Schedule = { ...weekly, id: "am", frequency: { kind: "interval", everyDays: 1 }, startDate: "2026-10-01" };
    const evening: Schedule = { ...morning, id: "pm", time: "20:00" };
    const mornings = ["2026-10-03", "2026-10-02", "2026-10-01"].map((d) => dose(d, `${d}T08:10:00`));
    const rate = (s: Schedule) => adherence(s, mornings, "2026-10-01", "2026-10-03", [morning, evening], noon("2026-10-04")).rate;
    expect(rate(morning)).toBe(1);
    expect(rate(evening)).toBe(0);
  });
});

describe("adherence over time", () => {
  const daily: Schedule = { id: "s", peptideId: null, peptideName: "Semaglutide", amount: 0.5, unit: "mg", frequency: { kind: "interval", everyDays: 1 }, time: "08:00", startDate: "2026-07-01", active: true };
  const log = (from: string, count: number) => Array.from({ length: count }, (_, i) => dose(`d${i}`, `${addDays(from, i)}T09:00:00`)).reverse();

  it("gives the same streak as Today, even when it's longer than the period", () => {
    const entries = log("2026-08-01", 60); // to 29 Sep
    const a = adherence(daily, entries, "2026-08-31", "2026-09-29", [daily], noon("2026-09-29"));
    expect(a.due).toBe(30);
    expect(a.streak).toBe(60);
    expect(a.streak).toBe(doseStreak([daily], entries, noon("2026-09-29")));
  });

  it("leaves paused days out", () => {
    const held: Schedule = { ...daily, pauses: [{ from: "2026-09-11", to: "2026-09-24" }] };
    const entries = [...log("2026-09-25", 1), ...log("2026-09-01", 10)];
    const a = adherence(held, entries, "2026-09-01", "2026-09-25", [held], noon("2026-09-25"));
    expect(a).toMatchObject({ due: 11, taken: 11, rate: 1, streak: 11, missed: [] });
  });
});

describe("dose changes", () => {
  it("doesn't call the same dose in another unit a change", () => {
    const log = [dose("b", "2026-09-28T09:00:00Z", 0.25), dose("a", "2026-09-21T09:00:00Z", 250, { unit: "mcg" })];
    expect(doseChanges(log, [])).toEqual([]);
    expect(doseChanges([dose("b", "2026-09-28T09:00:00Z", 25, { unit: "units" }), dose("a", "2026-09-21T09:00:00Z", 25, { unit: "mcg" })], [])).toHaveLength(1);
  });

  it("finds each change and the side effects in the next 3 days", () => {
    const entries = [dose("c", "2026-10-05T09:00:00Z", 1), dose("b", "2026-09-28T09:00:00Z", 0.5), dose("a", "2026-09-21T09:00:00Z", 0.5)];
    const symptoms = [
      { id: "x", at: "2026-10-06T09:00:00Z", symptom: "Nausea", severity: 2 as const },
      { id: "y", at: "2026-10-10T09:00:00Z", symptom: "Headache", severity: 1 as const },
    ];
    const changes = doseChanges(entries, symptoms);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ peptideName: "Semaglutide", from: "0.5 mg", to: "1 mg" });
    expect(changes[0].after.map((s) => s.symptom)).toEqual(["Nausea"]);
  });
});

describe("spend", () => {
  const vial = (id: string, mixedOn: string, cost?: number): Vial => ({ id, peptideId: null, peptideName: "BPC-157", vialMg: 10, waterMl: 2, mixedOn, discardAfterDays: 28, finished: false, cost });

  it("totals by month and works out cost per dose", () => {
    const vials = [vial("v1", "2026-09-03", 40), vial("v2", "2026-10-01", 50), vial("v3", "2026-10-02")];
    const entries = [dose("a", "2026-09-04T09:00:00Z", 500, { unit: "mcg", vialId: "v1", peptideName: "BPC-157" }), dose("b", "2026-09-05T09:00:00Z", 1, { vialId: "v1", peptideName: "BPC-157" })];
    const s = spend(vials, entries);
    expect(s.total).toBe(90);
    expect(s.byMonth).toEqual([
      { month: "2026-09", total: 40 },
      { month: "2026-10", total: 50 },
    ]);
    // 0.5 mg and 1 mg from a £40, 10 mg vial = £2 and £4, so £3 on average.
    expect(s.perDose).toEqual([{ peptideName: "BPC-157", cost: 3, doses: 2 }]);
    expect(spend(vials, entries, "2026-10-01").total).toBe(50);
  });
});
