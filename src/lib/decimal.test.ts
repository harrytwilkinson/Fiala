import { describe, expect, it } from "vitest";
import { isUnreadable, parseDecimal, parseWhole } from "./decimal";

describe("parseDecimal", () => {
  it("reads a comma as a decimal point, never cutting the number short", () => {
    expect(parseDecimal("2,5")).toBe(2.5);
    expect(parseDecimal("7,5")).toBe(7.5);
    expect(parseDecimal("49,99")).toBe(49.99);
    expect(parseDecimal("0,125")).toBe(0.125);
    expect(parseDecimal(",5")).toBe(0.5);
  });

  it("still reads points, whole numbers and half-typed numbers", () => {
    expect(parseDecimal("2.5")).toBe(2.5);
    expect(parseDecimal(" 250 ")).toBe(250);
    expect(parseDecimal("1500")).toBe(1500);
    expect(parseDecimal("1.125")).toBe(1.125);
    expect(parseDecimal("2,")).toBe(2);
  });

  it("refuses to guess at anything unclear", () => {
    for (const t of ["", "1,500", "1 500", "1.500,5", "1,500.5", "2.5mg", "-5", "1e3", ".", ",", "abc"]) expect(parseDecimal(t)).toBeNaN();
  });
});

describe("parseWhole", () => {
  it("takes digits only", () => {
    expect(parseWhole("28")).toBe(28);
    expect(parseWhole("3,5")).toBeNaN();
    expect(parseWhole("3.5")).toBeNaN();
    expect(parseWhole("")).toBeNaN();
  });
});

it("an empty box isn't unreadable", () => {
  expect(isUnreadable("")).toBe(false);
  expect(isUnreadable("2,5")).toBe(false);
  expect(isUnreadable("1,500")).toBe(true);
});
