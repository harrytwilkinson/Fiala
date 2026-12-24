import { describe, expect, it } from "vitest";
import { suggestSite, toCsv, type DoseEntry } from "./doseLog";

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
