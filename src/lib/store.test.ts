import { afterEach, describe, expect, it, vi } from "vitest";
import { createCollection, hasUnsaved, migrateKey, retryUnsaved } from "./store";

function stubStorage(initial: Record<string, string>) {
  const data = new Map(Object.entries(initial));
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  });
  return data;
}

describe("migrateKey (app rename)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("moves data from the old key to the new one", () => {
    const data = stubStorage({ "peptide-compass:doses:v1": '[{"id":"d1"}]' });
    migrateKey("peptide-compass:doses:v1", "fiala:doses:v1");
    expect(data.get("fiala:doses:v1")).toBe('[{"id":"d1"}]');
    expect(data.has("peptide-compass:doses:v1")).toBe(false);
  });

  it("never overwrites data already under the new key", () => {
    const data = stubStorage({ "peptide-compass:doses:v1": "old", "fiala:doses:v1": "new" });
    migrateKey("peptide-compass:doses:v1", "fiala:doses:v1");
    expect(data.get("fiala:doses:v1")).toBe("new");
  });

  it("does nothing when there's no old data, and survives blocked storage", () => {
    const data = stubStorage({});
    migrateKey("a", "b");
    expect(data.size).toBe(0);
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    expect(() => migrateKey("a", "b")).not.toThrow();
  });
});

describe("changes the device won't store", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is reported until a retry works, and nothing is lost meanwhile", () => {
    const data = stubStorage({});
    const list = createCollection<{ id: string }>("t:full");
    list.replaceAll([{ id: "a" }]);
    expect(hasUnsaved()).toBe(false);

    const working = localStorage.setItem;
    localStorage.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    list.replaceAll([{ id: "b" }, { id: "a" }]);
    expect(hasUnsaved()).toBe(true);
    expect(list.get()).toHaveLength(2);
    expect(data.get("t:full")).toBe('[{"id":"a"}]');
    expect(retryUnsaved()).toBe(false);

    localStorage.setItem = working;
    expect(retryUnsaved()).toBe(true);
    expect(hasUnsaved()).toBe(false);
    expect(JSON.parse(data.get("t:full")!)).toHaveLength(2);
  });

  it("keeps a copy of saved data it can't read before anything writes over it", () => {
    const data = stubStorage({ "t:bad": '[{"id":"a"},{"id"' });
    const list = createCollection<{ id: string }>("t:bad");
    expect(list.get()).toEqual([]);
    list.replaceAll([{ id: "new" }]);
    expect(data.get("t:bad:unreadable")).toBe('[{"id":"a"},{"id"');
  });
});

describe("one damaged record", () => {
  afterEach(() => vi.unstubAllGlobals());
  type Row = { id: string; at: string };
  const byDate = (rows: Row[]) => [...rows].sort((a, b) => b.at.localeCompare(a.at));
  const isRow = (x: unknown): x is Row => typeof (x as Row)?.at === "string";

  it("doesn't hide the good ones, and a full copy is kept", () => {
    const raw = '[{"id":"a","at":"1"},{"id":"b"},null,{"id":"c","at":"3"}]';
    const data = stubStorage({ "t:part": raw });
    const list = createCollection<Row>("t:part", byDate, undefined, isRow);
    expect(list.get().map((r) => r.id)).toEqual(["c", "a"]);
    list.add({ at: "4" });
    expect(JSON.parse(data.get("t:part")!)).toHaveLength(3);
    expect(data.get("t:part:unreadable")).toBe(raw);
  });

  it("never drops a record the app can still show", () => {
    stubStorage({ "t:odd": '[{"id":"a","at":"1","extra":true},{"id":"b","at":"2"}]' });
    const strict = (x: unknown): x is Row => isRow(x) && !("extra" in x);
    expect(createCollection<Row>("t:odd", byDate, undefined, strict).get()).toHaveLength(2);
  });
});

describe("a saved list", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("stores every add, edit and delete, and only touches the record asked for", () => {
    const data = stubStorage({});
    const list = createCollection<{ id: string; n: number }>("t:list");
    const saved = () => JSON.parse(data.get("t:list")!) as { id: string; n: number }[];
    const a = list.add({ n: 1 });
    const b = list.add({ n: 2 });
    const c = list.add({ n: 3 });
    expect(saved().map((x) => x.n)).toEqual([3, 2, 1]);
    expect(new Set([a.id, b.id, c.id]).size).toBe(3);

    list.update(b.id, { n: 20 });
    expect(saved().map((x) => x.n)).toEqual([3, 20, 1]);
    list.remove(b.id);
    expect(saved().map((x) => x.n)).toEqual([3, 1]);

    // Opening the app again reads back the same list.
    expect(createCollection<{ id: string; n: number }>("t:list").get()).toEqual(list.get());
  });
});
