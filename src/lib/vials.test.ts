import { describe, expect, it } from "vitest";
import type { DoseEntry } from "./doseLog";
import { defaultVialFor, doseMg, runOutDates, vialStatus, type Vial } from "./vials";

const vial: Vial = {
  id: "v1",
  peptideId: "bpc-157",
  peptideName: "BPC-157",
  vialMg: 5,
  waterMl: 2,
  mixedOn: "2026-10-01",
  discardAfterDays: 28,
  finished: false,
};

function dose(amount: number, unit: DoseEntry["unit"], takenAt: string, vialId = "v1"): DoseEntry {
  return { id: takenAt, peptideId: "bpc-157", peptideName: "BPC-157", amount, unit, takenAt, vialId };
}

describe("doseMg", () => {
  it("converts each unit to mg", () => {
    expect(doseMg({ amount: 250, unit: "mcg" }, vial)).toBeCloseTo(0.25);
    expect(doseMg({ amount: 0.5, unit: "mg" }, vial)).toBeCloseTo(0.5);
    // 2.5 mg/mL, 10 units = 0.1 mL = 0.25 mg
    expect(doseMg({ amount: 10, unit: "units" }, vial)).toBeCloseTo(0.25);
  });
});

describe("vialStatus", () => {
  it("tracks remaining peptide and doses left from logged doses", () => {
    const entries = [dose(10, "units", "2026-10-03T08:00:00Z"), dose(250, "mcg", "2026-10-02T08:00:00Z"), dose(1, "mg", "2026-10-02T09:00:00Z", "other")];
    const s = vialStatus(vial, entries, "2026-10-05");
    expect(s.dosesLogged).toBe(2);
    expect(s.usedMg).toBeCloseTo(0.5);
    expect(s.remainingMg).toBeCloseTo(4.5);
    expect(s.dosesLeft).toBe(18);
    expect(s.daysSinceMixed).toBe(4);
    expect(s.discardOn).toBe("2026-10-29");
    expect(s.daysUntilDiscard).toBe(24);
    expect(s.expired).toBe(false);
    expect(s.low).toBe(false);
  });

  it("flags expiring, expired, low and empty vials", () => {
    expect(vialStatus(vial, [], "2026-10-27").expiringSoon).toBe(true);
    expect(vialStatus(vial, [], "2026-10-30").expired).toBe(true);

    const nearlyEmpty = [dose(2, "mg", "2026-10-03T08:00:00Z"), dose(2, "mg", "2026-10-02T08:00:00Z")];
    const s = vialStatus(vial, nearlyEmpty, "2026-10-05");
    expect(s.remainingMg).toBeCloseTo(1);
    expect(s.dosesLeft).toBe(0);
    expect(s.low).toBe(true);

    const over = vialStatus(vial, [dose(6, "mg", "2026-10-03T08:00:00Z")], "2026-10-05");
    expect(over.remainingMg).toBe(0);
    expect(over.empty).toBe(true);
    expect(over.low).toBe(false);
  });

  it("starts each warning on the right day and dose", () => {
    const on = (day: string) => vialStatus(vial, [], day); // discard by 29 October
    expect([on("2026-10-25").expiringSoon, on("2026-10-26").expiringSoon, on("2026-10-29").expiringSoon]).toEqual([false, true, true]);
    expect([on("2026-10-29").expired, on("2026-10-30").expired]).toEqual([false, true]);
    const left = (mg: number) => vialStatus({ ...vial, vialMg: mg + 1 }, [dose(1, "mg", "2026-10-03T08:00:00Z")], "2026-10-05");
    expect([left(3).dosesLeft, left(3).low]).toEqual([3, false]);
    expect([left(2).dosesLeft, left(2).low]).toEqual([2, true]);
  });

  it("has no dose estimate before any dose is logged", () => {
    expect(vialStatus(vial, [], "2026-10-05").dosesLeft).toBeUndefined();
  });
});

describe("defaultVialFor", () => {
  it("picks the oldest active vial of that peptide", () => {
    const newer = { ...vial, id: "v2", mixedOn: "2026-10-04" };
    const finished = { ...vial, id: "v0", mixedOn: "2026-09-01", finished: true };
    expect(defaultVialFor([newer, vial, finished], "BPC-157", [], "2026-10-05")?.id).toBe("v1");
    expect(defaultVialFor([newer], "TB-500", [], "2026-10-05")).toBeUndefined();
    expect(defaultVialFor([finished], "BPC-157", [], "2026-09-05")).toBeUndefined();
  });

  it("skips a vial that's empty or past its discard date while a good one is open", () => {
    const newer = { ...vial, id: "v2", mixedOn: "2026-10-20" };
    expect(defaultVialFor([vial, newer], "BPC-157", [], "2026-11-01")?.id).toBe("v2"); // v1 expired on 29 Oct
    expect(defaultVialFor([vial, newer], "BPC-157", [dose(5, "mg", "2026-10-21T09:00:00Z")], "2026-10-22")?.id).toBe("v2");
    // With nothing better open, the old one is still offered.
    expect(defaultVialFor([vial], "BPC-157", [], "2026-11-01")?.id).toBe("v1");
  });
});

describe("runOutDates", () => {
  const daily = {
    id: "s1",
    peptideId: "bpc-157",
    peptideName: "BPC-157",
    amount: 250,
    unit: "mcg" as const,
    frequency: { kind: "interval" as const, everyDays: 1 },
    time: "08:00",
    startDate: "2026-10-01",
    active: true,
  };
  const today = "2026-10-10";
  const small: Vial = { ...vial, vialMg: 0.75 }; // three doses, discard by 29 October
  const dates = (vials: Vial[], schedules = [daily], entries: DoseEntry[] = []) => Object.fromEntries(runOutDates(vials, schedules, entries, today));

  it("counts forward through scheduled days, before any dose is logged from it too", () => {
    expect(dates([small])).toEqual({ v1: "2026-10-12" });
  });

  it("skips today's dose once it has been taken", () => {
    const taken = { ...dose(250, "mcg", new Date(2026, 9, 10, 8).toISOString()), scheduleId: "s1" };
    expect(dates([{ ...small, vialMg: 1 }], [daily], [taken])).toEqual({ v1: "2026-10-13" });
  });

  it("counts twice-daily schedules twice", () => {
    expect(dates([{ ...small, vialMg: 1 }], [daily, { ...daily, id: "s2", time: "20:00" }])).toEqual({ v1: "2026-10-11" });
  });

  it("reads syringe units by the vial's own strength", () => {
    // 0.75 mg in 1 mL: 25 units is 0.1875 mg, so four doses.
    expect(dates([{ ...small, waterMl: 1 }], [{ ...daily, amount: 25, unit: "units" as never }])).toEqual({ v1: "2026-10-13" });
  });

  it("uses vials of the same peptide in turn, oldest first", () => {
    const second: Vial = { ...small, id: "v2", mixedOn: "2026-10-09" };
    expect(dates([second, small])).toEqual({ v1: "2026-10-12", v2: "2026-10-15" });
  });

  it("gives no date to a vial that will be thrown away first, and moves on to the next", () => {
    expect(dates([{ ...vial, mixedOn: "2026-09-14" }])).toEqual({}); // 20 doses, but 2 days left
    const second: Vial = { ...small, id: "v2", mixedOn: "2026-10-09" };
    expect(dates([{ ...vial, mixedOn: "2026-09-14" }, second])).toEqual({ v2: "2026-10-15" }); // from the 13th
    expect(dates([{ ...small, mixedOn: "2026-08-01" }])).toEqual({}); // past its date already
    // Mixed later, but with a shorter life: its date still counts.
    const short: Vial = { ...vial, id: "v2", mixedOn: "2026-10-09", discardAfterDays: 5 };
    expect(dates([small, short])).toEqual({ v1: "2026-10-12" });
  });

  it("is unknown when nothing is scheduled or the vial is finished", () => {
    expect(dates([small], [])).toEqual({});
    expect(dates([small], [{ ...daily, peptideName: "TB-500" }])).toEqual({});
    expect(dates([small], [{ ...daily, active: false }])).toEqual({});
    // Nor does a paused, smaller dose keep a vial going that the running one has used up.
    expect(dates([{ ...small, vialMg: 0.8 }], [daily, { ...daily, id: "s2", amount: 10, active: false }])).toEqual({ v1: "2026-10-12" });
    expect(dates([{ ...small, finished: true }])).toEqual({});
  });
});
