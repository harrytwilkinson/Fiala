import { describe, expect, it } from "vitest";
import { BACKUP_VERSION, BackupError, backupFileName, backupIsDue, buildBackup, mergeData, parseBackup, type BackupData } from "./backup";

const data: BackupData = {
  doses: [{ id: "d1", peptideId: "bpc-157", peptideName: "BPC-157", amount: 250, unit: "mcg", takenAt: "2026-10-05T08:00:00.000Z", vialId: "v1", site: "Abdomen – left" }],
  vials: [{ id: "v1", peptideId: "bpc-157", peptideName: "BPC-157", vialMg: 5, waterMl: 2, mixedOn: "2026-10-01", discardAfterDays: 28, finished: false }],
  schedules: [
    { id: "s1", peptideId: null, peptideName: "Custom", amount: 1, unit: "mg", frequency: { kind: "weekly", days: [1, 4] }, time: "08:30", startDate: "2026-10-05", active: true },
    { id: "s2", peptideId: "tb-500", peptideName: "TB-500", amount: 2, unit: "mg", frequency: { kind: "interval", everyDays: 3 }, time: "20:00", startDate: "2026-10-05", endDate: "2026-12-31", active: false },
  ],
  measurements: [{ id: "m1", date: "2026-10-05", weightKg: 82.4, waistCm: 90 }],
  symptoms: [{ id: "x1", at: "2026-10-05T10:00:00.000Z", symptom: "Nausea", severity: 2, relatedTo: "Semaglutide" }],
  cycles: [{ id: "c1", peptideId: "bpc-157", peptideName: "BPC-157", startDate: "2026-11-02", weeksOn: 4, weeksOff: 2, repeats: 2 }],
  titrations: [{ id: "t1", productId: "wegovy", stepIndex: 1, stepStartedOn: "2026-10-29", history: [{ stepIndex: 0, startedOn: "2026-10-01" }] }],
};

describe("backup round trip", () => {
  it("restores exactly what was exported", () => {
    const file = buildBackup(data, new Date("2026-10-05T12:00:00Z"));
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.data).toEqual(data);
    expect(parsed.skipped).toBe(0);
    expect(parsed.exportedAt).toBe("2026-10-05T12:00:00.000Z");
  });

  it("names files by local date", () => {
    expect(backupFileName(new Date(2026, 9, 5, 23, 30))).toBe("fiala-backup-2026-10-05.json");
  });
});

describe("parseBackup validation", () => {
  it("rejects files that aren't backups", () => {
    expect(() => parseBackup("not json")).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify({ hello: "world" }))).toThrow(/isn't a Fiala backup/);
    expect(() => parseBackup(JSON.stringify([1, 2]))).toThrow(BackupError);
  });

  it("skips dates and repeats that would never come round", () => {
    const file = JSON.parse(JSON.stringify(buildBackup(data)));
    const vial = data.vials[0];
    const every = (everyDays: unknown) => ({ ...data.schedules[1], id: `e${everyDays}`, frequency: { kind: "interval", everyDays } });
    file.data.vials = [vial, { ...vial, id: "x", mixedOn: "2026-10-01T08:00" }, { ...vial, id: "y", mixedOn: "1 October" }];
    file.data.schedules = [every(3), every(0), every(1.5), every("2")];
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.data.vials).toEqual([vial]);
    expect(parsed.data.schedules).toEqual([every(3)]);
    expect(parsed.skipped).toBe(5);
  });

  it("rejects backups from the very next version", () => {
    expect(() => parseBackup(JSON.stringify({ ...buildBackup(data), version: BACKUP_VERSION + 1 }))).toThrow(/newer version/);
  });

  it("rejects backups from a newer app version", () => {
    const file = { ...buildBackup(data), version: 99 };
    expect(() => parseBackup(JSON.stringify(file))).toThrow(/newer version/);
  });

  it("skips malformed records and keeps the good ones", () => {
    const file = buildBackup(data);
    const tampered = JSON.parse(JSON.stringify(file));
    tampered.data.doses.push({ id: "bad", peptideName: "X", amount: -1, unit: "mcg", takenAt: "2026-10-05" });
    tampered.data.doses.push({ id: "bad2", peptideId: null, peptideName: "X", amount: 1, unit: "ml", takenAt: "2026-10-05" });
    tampered.data.vials.push({ id: "bad3", peptideId: null, peptideName: "X", vialMg: 5, waterMl: 2, mixedOn: "5 Oct", discardAfterDays: 28, finished: false });
    tampered.data.schedules.push({ ...data.schedules[0], id: "bad4", frequency: { kind: "weekly", days: [] } });
    tampered.data.schedules.push({ ...data.schedules[0], id: "bad5", time: "8am" });
    tampered.data.schedules.push("nonsense");
    const parsed = parseBackup(JSON.stringify(tampered));
    expect(parsed.skipped).toBe(6);
    expect(parsed.data).toEqual(data);
  });

  it("keeps pauses, scheduled days and time zones, and rejects broken ones", () => {
    const file = JSON.parse(JSON.stringify(buildBackup(data)));
    const held = { ...data.schedules[0], id: "p1", active: false, pauses: [{ from: "2026-10-01", to: "2026-10-04" }, { from: "2026-10-09" }] };
    const dosed = { ...data.doses[0], id: "z1", scheduleId: "s1", dueOn: "2026-10-05", tzOffset: -60 };
    file.data.schedules = [held, { ...held, id: "p2", pauses: [{ to: "2026-10-04" }] }, { ...held, id: "p3", pauses: "x" }];
    file.data.doses = [dosed, { ...dosed, id: "z2", dueOn: "today" }, { ...dosed, id: "z3", tzOffset: "GMT" }];
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.data.schedules).toEqual([held]);
    expect(parsed.data.doses).toEqual([dosed]);
    expect(parsed.skipped).toBe(4);
  });

  it("takes a record that's in the file twice once, and says so when a whole section is damaged", () => {
    const file = JSON.parse(JSON.stringify(buildBackup(data)));
    file.data.doses.push(file.data.doses[0]);
    file.data.vials = "oops";
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.data.doses).toHaveLength(1);
    expect(parsed.data.vials).toEqual([]);
    expect(parsed.skipped).toBe(1);
  });

  it("still restores backups made under the app's old name", () => {
    const legacy = { ...buildBackup(data), app: "peptide-compass" };
    expect(parseBackup(JSON.stringify(legacy)).data).toEqual(data);
    expect(() => parseBackup(JSON.stringify({ ...legacy, app: "something-else" }))).toThrow(BackupError);
  });

  it("treats missing lists as empty", () => {
    const parsed = parseBackup(JSON.stringify({ app: "fiala", version: 1, data: { doses: data.doses } }));
    expect(parsed.data.vials).toEqual([]);
    expect(parsed.data.schedules).toEqual([]);
    expect(parsed.data.measurements).toEqual([]); // older backups have no measurements or symptoms
    expect(parsed.data.cycles).toEqual([]); // or plans
    expect(parsed.data.titrations).toEqual([]);
    expect(parsed.data.symptoms).toEqual([]);
  });

  it("skips malformed measurements and symptoms", () => {
    const parsed = parseBackup(
      JSON.stringify({
        app: "fiala",
        version: 1,
        data: {
          measurements: [...data.measurements, { id: "m2", date: "2026-10-06" }, { id: "m3", date: "bad", weightKg: 80 }],
          symptoms: [...data.symptoms, { id: "x2", at: "2026-10-05T10:00:00Z", symptom: "Headache", severity: 5 }],
        },
      }),
    );
    expect(parsed.data.measurements).toEqual(data.measurements);
    expect(parsed.data.symptoms).toEqual(data.symptoms);
    expect(parsed.skipped).toBe(3);
  });
});

describe("mergeData", () => {
  it("adds only records that aren't already present", () => {
    const current: BackupData = { doses: [{ ...data.doses[0], amount: 999 }], vials: [], schedules: [], measurements: [], symptoms: [], cycles: [], titrations: [] };
    const { data: merged, added } = mergeData(current, data);
    expect(added).toBe(7); // the vial, both schedules, the measurement, the symptom and both plans; d1 already exists
    expect(merged.doses).toHaveLength(1);
    expect(merged.doses[0].amount).toBe(999); // existing record wins
    expect(merged.vials).toHaveLength(1);
    expect(merged.schedules).toHaveLength(2);
  });
});

describe("backupIsDue", () => {
  it("nudges when there is data and no recent backup", () => {
    expect(backupIsDue(null, false, "2026-10-05")).toBe(false);
    expect(backupIsDue(null, true, "2026-10-05")).toBe(true);
    expect(backupIsDue("2026-09-20T10:00:00Z", true, "2026-10-05")).toBe(false);
    expect(backupIsDue("2026-09-01T10:00:00Z", true, "2026-10-05")).toBe(true);
    expect(backupIsDue("garbage", true, "2026-10-05")).toBe(true);
  });
});
