import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BackupData } from "./backup";

// The real lists, on a pretend device. Modules are reloaded for each test because each list reads storage once, on import.

let data: Map<string, string>;
let room = Infinity;

function device(initial: Record<string, string> = {}) {
  data = new Map(Object.entries(initial));
  room = Infinity;
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (v.length > room) throw new Error("QuotaExceededError");
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
  });
  vi.resetModules();
}

const sample = (id: string): BackupData => ({
  doses: [{ id: `d${id}`, peptideId: null, peptideName: "Test", amount: 1, unit: "mg", takenAt: "2026-10-05T09:00:00.000Z" }],
  vials: [{ id: `v${id}`, peptideId: null, peptideName: "Test", vialMg: 5, waterMl: 2, mixedOn: "2026-10-01", discardAfterDays: 28, finished: false, cost: 40 }],
  schedules: [{ id: `s${id}`, peptideId: null, peptideName: "Test", amount: 1, unit: "mg", frequency: { kind: "interval", everyDays: 1 }, time: "08:00", startDate: "2026-10-01", active: true }],
  measurements: [{ id: `m${id}`, date: "2026-10-01", weightKg: 80 }],
  symptoms: [{ id: `y${id}`, at: "2026-10-05T10:00:00.000Z", symptom: "Nausea", severity: 1 }],
  cycles: [{ id: `c${id}`, peptideId: null, peptideName: "Test", startDate: "2026-10-01", weeksOn: 4, weeksOff: 2, repeats: 1 }],
  titrations: [{ id: `t${id}`, productId: "wegovy", stepIndex: 1, stepStartedOn: "2026-10-01", history: [{ stepIndex: 0, startedOn: "2026-09-01" }] }],
});
const LISTS = ["doses", "vials", "schedules", "measurements", "symptoms", "cycles", "titrations"] as const;
const ids = (d: BackupData) => LISTS.map((k) => d[k].map((x) => x.id).sort());

describe("backup and restore on a device", () => {
  beforeEach(() => device());
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the storage names people's logs are already saved under", async () => {
    const { restoreBackup } = await import("./backupDevice");
    restoreBackup(sample("1"), "replace");
    // Renaming any of these would make everyone's records vanish on the next update.
    for (const name of LISTS) expect(JSON.parse(data.get(`fiala:${name}:v1`) ?? "[]"), name).toHaveLength(1);
  });

  it("puts back every kind of record after a fresh start", async () => {
    const first = await import("./backupDevice");
    first.restoreBackup(sample("1"), "replace");
    const { buildBackup, parseBackup } = await import("./backup");
    const file = JSON.stringify(buildBackup(first.currentData()));

    device();
    const second = await import("./backupDevice");
    const parsed = parseBackup(file);
    expect(parsed.skipped).toBe(0);
    expect(second.restoreBackup(parsed.data, "replace")).toBe(7);
    expect(second.currentData()).toEqual(sample("1"));
  });

  it("adds without losing anything, and replaces only when asked", async () => {
    const { currentData, restoreBackup } = await import("./backupDevice");
    restoreBackup(sample("1"), "replace");
    expect(restoreBackup(sample("2"), "merge")).toBe(7);
    expect(ids(currentData()).every((l) => l.length === 2)).toBe(true);
    restoreBackup(sample("3"), "replace");
    expect(ids(currentData())).toEqual(ids(sample("3")));
  });

  it("only counts as backed up once the file is really saved", async () => {
    const saved = vi.fn<() => Promise<string>>();
    vi.doMock("./files", () => ({ saveFile: saved, canShareFiles: () => true }));
    const { exportBackup } = await import("./backupDevice");
    saved.mockResolvedValueOnce("cancelled");
    expect(await exportBackup(true, {})).toBe("cancelled");
    saved.mockRejectedValueOnce(new Error("no room"));
    await expect(exportBackup(true, {})).rejects.toThrow("no room");
    expect(data.has("fiala:last-backup")).toBe(false);
    saved.mockResolvedValueOnce("shared");
    await exportBackup(true, {});
    expect(data.has("fiala:last-backup")).toBe(true);
    vi.doUnmock("./files");
  });

  it("puts everything back as it was when the device has no room", async () => {
    const { currentData, restoreBackup } = await import("./backupDevice");
    const { hasUnsaved } = await import("./store");
    restoreBackup(sample("1"), "replace");
    const stored = new Map(data);
    const big = sample("2");
    big.vials = Array.from({ length: 200 }, (_, i) => ({ ...big.vials[0], id: `v${i}` }));
    room = 2000;
    expect(restoreBackup(big, "replace")).toBeNull();
    expect(currentData()).toEqual(sample("1"));
    expect(data).toEqual(stored);
    expect(hasUnsaved()).toBe(false);
  });

  it("carries units, currency, theme and followed peptides to a new device", async () => {
    vi.stubGlobal("document", { styleSheets: [], documentElement: { style: { removeProperty() {} } }, querySelectorAll: () => [] });
    const old = await import("./settings");
    old.applySettings({ weight: "st", length: "in", currency: "USD", theme: "dark", following: ["bpc-157"] }, true);
    const { buildBackup, parseBackup } = await import("./backup");
    const file = parseBackup(JSON.stringify(buildBackup(sample("1"), new Date(), old.currentSettings())));

    device({ "fiala:following:v1": '["semaglutide"]' });
    const { applySettings, currentSettings } = await import("./settings");
    // Added to a device already in use: only what's followed is added.
    applySettings(file.settings, false);
    expect(currentSettings()).toEqual({ weight: "kg", length: "cm", currency: "GBP", theme: "system", following: ["semaglutide", "bpc-157"] });
    applySettings(file.settings, true);
    expect(currentSettings()).toEqual(old.currentSettings());
    // The names they're saved under: renaming one would reset it for everyone.
    expect([data.get("fiala:currency:v1"), data.get("fiala:theme:v1"), data.get("fiala:body-units:v1"), data.get("fiala:following:v1")]).toEqual([
      "USD",
      "dark",
      '{"weight":"st","length":"in"}',
      '["bpc-157"]',
    ]);
  });

  it("ignores settings it doesn't know, and copes with older backups that have none", async () => {
    const { buildBackup, parseBackup } = await import("./backup");
    const { applySettings, currentSettings } = await import("./settings");
    const before = currentSettings();
    const odd = { weight: "ton", length: 3, currency: "XYZ", theme: "pink", following: "all" } as never;
    applySettings(parseBackup(JSON.stringify(buildBackup(sample("1"), new Date(), odd))).settings, true);
    applySettings(parseBackup(JSON.stringify(buildBackup(sample("1")))).settings, true);
    expect(currentSettings()).toEqual(before);
  });
});
