import { describe, expect, it } from "vitest";
import type { DoseEntry } from "./doseLog";
import type { Schedule } from "./schedules";
import { doseStreak, weekProgress } from "./streak";

const daily: Schedule = { id: "s", peptideId: null, peptideName: "Test", amount: 1, unit: "mg", frequency: { kind: "interval", everyDays: 1 }, time: "08:00", startDate: "2026-01-01", active: true };
const taken = (day: number): DoseEntry => ({ id: `e${day}`, peptideId: null, peptideName: "Test", amount: 1, unit: "mg", takenAt: new Date(2026, 0, day, 12).toISOString(), scheduleId: "s" });

const noon = (day: number) => new Date(2026, 0, day, 12);

describe("doseStreak", () => {
  it("counts back from yesterday when today isn't done yet", () => {
    expect(doseStreak([daily], [taken(9), taken(8), taken(7)], noon(10))).toBe(3);
  });
  it("includes today once it is logged", () => {
    expect(doseStreak([daily], [taken(10), taken(9)], noon(10))).toBe(2);
  });
  it("stops at the first missed day", () => {
    expect(doseStreak([daily], [taken(9), taken(7), taken(6)], noon(10))).toBe(1);
  });
  it("survives a pause", () => {
    const held: Schedule = { ...daily, pauses: [{ from: "2026-01-04", to: "2026-01-08" }] };
    expect(doseStreak([held], [taken(10), taken(9), taken(3), taken(2), taken(1)], noon(10))).toBe(5);
    expect(doseStreak([daily], [taken(10), taken(9), taken(3), taken(2), taken(1)], noon(10))).toBe(2);
  });
  it("is zero with no schedules", () => {
    expect(doseStreak([], [taken(9)], noon(10))).toBe(0);
  });
  it("counts a weekly dose in days too, from the first one of the run", () => {
    // Mondays: 5, 12 and 19 January 2026.
    const weekly: Schedule = { ...daily, frequency: { kind: "weekly", days: [1] } };
    const log = [taken(19), taken(12), taken(5)];
    expect(doseStreak([weekly], log, noon(19))).toBe(15);
    expect(doseStreak([weekly], log, noon(21))).toBe(17);
    expect(doseStreak([weekly], log, noon(26))).toBe(21); // the 26th is still to come
    expect(doseStreak([weekly], log, noon(27))).toBe(0); // missed
    expect(doseStreak([weekly], [taken(19), taken(5)], noon(21))).toBe(3);
  });
  it("isn't lost at midnight while last night's dose can still be logged", () => {
    const night: Schedule = { ...daily, time: "23:30" };
    const log = [8, 7].map((day) => ({ ...taken(day), takenAt: new Date(2026, 0, day, 23, 35).toISOString() }));
    expect(doseStreak([night], log, new Date(2026, 0, 9, 23, 50))).toBe(2);
    expect(doseStreak([night], log, new Date(2026, 0, 10, 0, 10))).toBe(2);
    expect(doseStreak([night], log, new Date(2026, 0, 10, 9, 0))).toBe(0);
  });
});

describe("weekProgress", () => {
  it("runs Monday to Sunday and leaves future days empty", () => {
    // 2026-01-07 is a Wednesday.
    const week = weekProgress([daily], [taken(5), taken(7)], "2026-01-07");
    expect(week.todayIndex).toBe(2);
    expect(week.days).toEqual([1, 0, 1, null, null, null, null]);
  });
});
