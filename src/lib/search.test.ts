import { describe, expect, it } from "vitest";
import { PEPTIDES } from "../data/peptides";
import { editDistance, searchItems } from "./search";

const ids = (q: string) => searchItems(PEPTIDES, q).map((p) => p.id);

describe("searchItems", () => {
  it("returns everything A to Z with no query", () => {
    const all = searchItems(PEPTIDES, "  ");
    expect(all).toHaveLength(PEPTIDES.length);
    expect(all[0].name.localeCompare(all[1].name)).toBeLessThan(0);
  });
  it("ignores hyphens, spaces and case", () => {
    expect(ids("bpc157")[0]).toBe("bpc-157");
    expect(ids("BPC 157")[0]).toBe("bpc-157");
    expect(ids("ghk cu")[0]).toBe("ghk-cu");
  });
  it("finds brand names", () => {
    expect(ids("ozempic")).toContain("semaglutide");
    expect(ids("mounj")).toContain("tirzepatide");
  });
  it("puts name matches ahead of matches on use", () => {
    expect(ids("sema")[0]).toBe("semaglutide");
  });
  it("still finds peptides by what they're used for", () => {
    expect(ids("weight").length).toBeGreaterThan(1);
  });
  it("finds British and American spellings alike", () => {
    const names = (q: string) => searchItems(PEPTIDES, q).map((p) => p.id);
    expect(names("anti-aging").length).toBeGreaterThan(0);
    expect(names("anti-aging")).toEqual(names("anti-ageing"));
    expect(names("insulin analogue")).toEqual(["insulin-analogs"]);
    expect(names("insulin analog")).toEqual(["insulin-analogs"]);
    expect(names("labor")).toEqual(names("labour"));
  });
  it("copes with common misspellings", () => {
    expect(ids("semiglutide")[0]).toBe("semaglutide");
    expect(ids("tirzepitide")[0]).toBe("tirzepatide");
    expect(ids("ipamorelen")[0]).toBe("ipamorelin");
  });
  it("doesn't guess at nonsense or very short queries", () => {
    expect(ids("zzzzzzzz")).toEqual([]);
    expect(ids("qxz")).toEqual([]);
  });
});

describe("editDistance", () => {
  it("counts edits and gives up past the limit", () => {
    expect(editDistance("kitten", "sitting", 3)).toBe(3);
    expect(editDistance("kitten", "sitting", 1)).toBe(2);
  });
});
