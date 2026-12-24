import { describe, expect, it } from "vitest";
import { sortByDate, suggestSite, toCsv, type DoseEntry } from "./doseLog";

describe("toCsv", () => {
  const entry = (notes: string): DoseEntry => ({ id: "a", peptideId: "bpc-157", peptideName: "BPC-157", amount: 250, unit: "mcg", takenAt: "2026-12-01T08:00:00.000Z", notes });
  const cell = (notes: string) => toCsv([entry(notes)]).split("\n").slice(1).join("\n");
  it("keeps notes that look like a formula as text, so a spreadsheet can't run them", () => {
    for (const note of ['=HYPERLINK("http://x")', "+1 day", "-sore", "@home", "\tx"]) expect(cell(note)).toContain(`"'${note.replace(/"/g, '""')}"`);
  });
  it("leaves ordinary notes alone", () => {
    expect(cell("sore, a \"bit\" = fine")).toContain('"sore, a ""bit"" = fine"');
    expect(cell("sore")).not.toContain("'");
  });
  it("gives the date and time where the dose was taken, and the vial", () => {
    // 23:30 in New York (UTC-5), which is the next day in UTC.
    const e = { ...entry(""), takenAt: "2026-12-02T04:30:00.000Z", tzOffset: 300, vialId: "v1" };
    const [header, row] = toCsv([e], (x) => (x.vialId === "v1" ? "5 mg vial" : undefined)).split("\n");
    expect(header).toBe("\uFEFFdate,time,peptide,amount,unit,vial,site,notes,taken_at_utc");
    expect(row).toBe('"2026-12-01","23:30","BPC-157","250","mcg","5 mg vial","","","2026-12-02T04:30:00.000Z"');
  });
});

describe("sortByDate", () => {
  it("puts the newest dose first, which everything reading the log relies on", () => {
    const at = (takenAt: string): DoseEntry => ({ id: takenAt, peptideId: null, peptideName: "Test", amount: 1, unit: "mg", takenAt });
    const [a, b, c] = ["2026-10-01T08:00:00.000Z", "2026-10-02T08:00:00.000Z", "2026-10-02T20:00:00.000Z"].map(at);
    expect(sortByDate([b, a, c])).toEqual([c, b, a]);
  });
});

describe("suggestSite", () => {
  it("waits for some site history", () => {
    expect(suggestSite(new Map())).toBeUndefined();
  });

  it("prefers sites never used, in list order", () => {
    expect(suggestSite(new Map([["Abdomen – left", 1]]))).toBe("Abdomen – right");
  });

  it("otherwise picks the site rested longest", () => {
    const all = new Map([
      ["Abdomen – left", 1],
      ["Abdomen – right", 4],
      ["Thigh – left", 9],
      ["Thigh – right", 2],
      ["Upper arm – left", 3],
      ["Upper arm – right", 5],
      ["Glute – left", 6],
      ["Glute – right", 0],
    ]);
    expect(suggestSite(all)).toBe("Thigh – left");
  });
});
