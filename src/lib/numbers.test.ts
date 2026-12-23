import { describe, expect, it } from "vitest";
import { amountProblem, isSideways, parseAmount, parseWhole } from "./numbers";

describe("reading typed numbers", () => {
  it("reads a decimal comma the same as a decimal point", () => {
    for (const [comma, point] of [["2,5", 2.5], ["0,125", 0.125], ["1,5", 1.5], [",5", 0.5], ["12,25", 12.25], ["2,", 2], ["0,2500", 0.25]] as const) {
      expect(parseAmount(comma)).toBe(point);
      expect(parseAmount(comma.replace(",", "."))).toBe(point);
    }
    expect(parseAmount(" 250 ")).toBe(250);
  });

  it("refuses anything unclear instead of guessing", () => {
    for (const bad of ["1,000", "250,000", "1 000", "1.000,5", "1,2,3", "1/2", "10mg", "2.5abc", "1e3", "-5", "+5", "", " ", ".", ",", "NaN", "Infinity"]) {
      expect(parseAmount(bad), bad).toBeNaN();
    }
  });

  it("doesn't cut a fraction off a whole number", () => {
    expect(parseWhole("28")).toBe(28);
    expect(parseWhole("3.5")).toBeNaN();
    expect(parseWhole("3,5")).toBeNaN();
    expect(parseWhole("")).toBeNaN();
  });

  it("explains only what was typed and can't be read", () => {
    expect(amountProblem("")).toBeUndefined();
    expect(amountProblem("2,5")).toBeUndefined();
    expect(amountProblem("1,000")).toContain("1,000");
  });
});

describe("telling a drag from a scroll", () => {
  it("ignores taps, scrolls and slanted swipes", () => {
    expect(isSideways(0, 0)).toBe(false);
    expect(isSideways(6, 0)).toBe(false);
    expect(isSideways(12, -40)).toBe(false);
    expect(isSideways(20, 18)).toBe(false);
    expect(isSideways(-14, 3)).toBe(true);
  });
});
