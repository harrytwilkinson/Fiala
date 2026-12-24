import { describe, expect, it } from "vitest";
import { calculate, calculateBlend, doseForUnits, marksNote, readTyped, roundToTick, SYRINGES, toMg, tooBigNote, unitsText, validate, validateBlend, waterForTargetUnits } from "./reconstitution";

const [syr30, syr50, syr100] = SYRINGES;

describe("the converter's boxes", () => {
  it("read a dose in the unit chosen: 250 mcg from 10 mg in 2 mL is 5 units", () => {
    const boxes = { vialMg: "10", waterMl: "2", dose: "250" };
    expect(calculate(readTyped(boxes, "mcg", syr100)).doseUnits).toBeCloseTo(5);
    expect(calculate(readTyped({ ...boxes, dose: "0.25" }, "mg", syr100)).doseUnits).toBeCloseTo(5);
    expect(calculate(readTyped({ ...boxes, waterMl: "2,5" }, "mcg", syr100)).doseUnits).toBeCloseTo(6.25);
  });

  it("are never guessed at when empty or unreadable", () => {
    expect(validate(readTyped({ vialMg: "", waterMl: "2", dose: "x" }, "mcg", syr100)).map((e) => e.field)).toEqual(["vialMg", "doseMg"]);
  });
});

describe("calculate", () => {
  it("knows how each syringe is marked", () => {
    // 0.3 mL: every half unit. 0.5 mL: every unit. 1 mL: every 2 units.
    const marked = (units: number) => SYRINGES.map((s) => calculate({ vialMg: 1, waterMl: 1, doseMg: units / 100, syringe: s }).between === null);
    expect(marked(7.5)).toEqual([true, false, false]);
    expect(marked(7)).toEqual([true, true, false]);
    expect(marked(8)).toEqual([true, true, true]);
  });

  it("doesn't round up the doses in a vial, and questions far too much water", () => {
    expect(calculate({ vialMg: 5, waterMl: 2, doseMg: 2, syringe: syr100 }).dosesPerVial).toBeCloseTo(2.5);
    expect(calculate({ vialMg: 100, waterMl: 10, doseMg: 1, syringe: syr100 }).warnings).toEqual([]);
    expect(calculate({ vialMg: 100, waterMl: 11, doseMg: 1, syringe: syr100 }).warnings[0]).toMatch(/unusually large/);
  });

  it("handles the classic 5 mg vial + 2 mL water, 250 mcg dose", () => {
    const r = calculate({ vialMg: 5, waterMl: 2, doseMg: 0.25, syringe: syr100 });
    expect(r.concentrationMgPerMl).toBeCloseTo(2.5);
    expect(r.mcgPerUnit).toBeCloseTo(25);
    expect(r.doseVolumeMl).toBeCloseTo(0.1);
    expect(r.doseUnits).toBeCloseTo(10);
    expect(r.doseUnits).toBeCloseTo(10);
    expect(r.between).toBeNull();
    expect(r.dosesPerVial).toBeCloseTo(20);
    expect(r.warnings).toEqual([]);
  });

  it("handles 10 mg vial + 1 mL water, 2.5 mg dose", () => {
    const r = calculate({ vialMg: 10, waterMl: 1, doseMg: 2.5, syringe: syr50 });
    expect(r.doseUnits).toBeCloseTo(25);
    expect(r.dosesPerVial).toBeCloseTo(4);
  });

  it("says beside the answer when the dose doesn't fit, and which syringe would hold it", () => {
    const r = calculate({ vialMg: 5, waterMl: 5, doseMg: 0.5, syringe: syr30 });
    expect(r.doseUnits).toBeCloseTo(50);
    expect(r.tooBig).toEqual({ holds: 30, fits: syr50 });
    expect(tooBigNote(r.doseUnits, r.tooBig!)).toBe("50 units won't fit: this syringe holds 30. Use a larger syringe, or less water.");
    const huge = calculate({ vialMg: 5, waterMl: 5, doseMg: 2, syringe: syr100 });
    expect(huge.tooBig).toEqual({ holds: 100, fits: null });
  });

  it("accepts a draw that exactly fills the syringe", () => {
    // 0.3 mL comes out as 30.000000000000004 units for some of these.
    for (const vialMg of [1, 2, 3, 5, 6, 7, 10, 12, 15]) {
      for (const waterMl of [0.5, 1, 1.5, 2, 2.5, 3]) {
        const r = calculate({ vialMg, waterMl, doseMg: (vialMg / waterMl) * 0.3, syringe: syr30 });
        expect(r.tooBig, `${vialMg} mg in ${waterMl} mL`).toBeNull();
      }
    }
  });

  it("warns when the volume is too small to measure", () => {
    const r = calculate({ vialMg: 10, waterMl: 1, doseMg: 0.1, syringe: syr100 });
    expect(r.doseUnits).toBeCloseTo(1);
    expect(r.warnings.some((w) => w.includes("hard to measure"))).toBe(true);
  });

  it("never rounds a draw to a mark, and says which marks it falls between", () => {
    // 10 mg / 2 mL, 250 mcg => exactly 5 units, but a 1 mL syringe only has marks at 4 and 6
    const r = calculate({ vialMg: 10, waterMl: 2, doseMg: 0.25, syringe: syr100 });
    expect(r.doseUnits).toBeCloseTo(5);
    expect(r.between).toEqual({ below: 4, above: 6, better: SYRINGES[0] });
    expect(marksNote(r.doseUnits, r.between!)).toBe("Between the 4 and 6 marks. A 0.3 mL syringe marks 5 exactly.");
    expect(r.warnings).toEqual([]);
  });

  it("says nothing about marks when the dose sits on one, or doesn't fit the syringe", () => {
    expect(calculate({ vialMg: 5, waterMl: 2, doseMg: 0.25, syringe: syr100 }).between).toBeNull();
    expect(calculate({ vialMg: 5, waterMl: 5, doseMg: 2.55, syringe: SYRINGES[0] }).between).toBeNull();
  });

  it("shows a tiny draw as it is instead of rounding it to zero", () => {
    const r = calculate({ vialMg: 10, waterMl: 1, doseMg: 0.05, syringe: syr100 });
    expect(unitsText(r.doseUnits)).toBe("0.5");
    expect(marksNote(r.doseUnits, r.between!)).toBe("Below the first mark (2). A 0.3 mL syringe with half-unit marks shows 0.5 exactly.");
    // 2.13 units: no U-100 syringe has that mark, so the answer is more or less water, never a nearby mark
    const odd = calculate({ vialMg: 10, waterMl: 1, doseMg: 0.213, syringe: SYRINGES[0] });
    expect(odd.between).toMatchObject({ below: 2, above: 2.5, better: null });
    expect(marksNote(odd.doseUnits, odd.between!)).toContain("A different amount of water");
  });
});

describe("validate", () => {
  it("rejects zero, negative and NaN inputs", () => {
    const errors = validate({ vialMg: 0, waterMl: -1, doseMg: NaN, syringe: syr100 });
    expect(errors.map((e) => e.field).sort()).toEqual(["doseMg", "vialMg", "waterMl"]);
  });

  it("rejects a dose larger than the vial", () => {
    const errors = validate({ vialMg: 5, waterMl: 2, doseMg: 6, syringe: syr100 });
    expect(errors).toHaveLength(1);
    expect(errors[0].field).toBe("doseMg");
  });
});

describe("helpers", () => {
  it("converts mcg to mg", () => {
    expect(toMg(250, "mcg")).toBe(0.25);
    expect(toMg(2, "mg")).toBe(2);
  });

  it("rounds to ticks", () => {
    expect(roundToTick(11, 2)).toBe(12);
    expect(roundToTick(10.6, 0.5)).toBe(10.5);
  });

  it("computes water needed to land on a target unit mark", () => {
    // 5 mg vial, 250 mcg dose, want 10 units per dose -> 2 mL
    expect(waterForTargetUnits(5, 0.25, 10)).toBeCloseTo(2);
  });
});

describe("blends", () => {
  const syringe = SYRINGES[2];
  const glow = [
    { name: "GHK-Cu", mg: 50 },
    { name: "BPC-157", mg: 10 },
    { name: "TB-500", mg: 10 },
  ];

  it("works out the draw from one peptide's dose and what else comes with it", () => {
    // 3 mL water: BPC-157 is 3.33 mg/mL, so 0.5 mg is 0.15 mL = 15 units.
    const r = calculateBlend({ components: glow, waterMl: 3, basis: 1, doseMg: 0.5, syringe });
    expect(r.basis.doseUnits).toBeCloseTo(15);
    expect(r.basis.doseUnits).toBeCloseTo(15); // between the 14 and 16 marks on a 1 mL syringe
    const [ghk, bpc, tb] = r.perDraw;
    expect(bpc.mg).toBeCloseTo(0.5); // exactly the prescribed dose
    expect(tb.mg).toBeCloseTo(bpc.mg);
    expect(ghk.mg).toBeCloseTo(bpc.mg * 5);
  });

  it("validates the blend", () => {
    expect(validateBlend({ components: glow, waterMl: 3, basis: 1, doseMg: 0.5, syringe })).toEqual([]);
    expect(validateBlend({ components: [glow[0]], waterMl: 3, basis: 0, doseMg: 1, syringe })[0].field).toBe("components");
    expect(validateBlend({ components: [...glow, { name: "", mg: 5 }], waterMl: 3, basis: 0, doseMg: 1, syringe })[0].field).toBe("components");
    expect(validateBlend({ components: glow, waterMl: 0, basis: 0, doseMg: 1, syringe })[0].field).toBe("waterMl");
    expect(validateBlend({ components: glow, waterMl: 3, basis: 1, doseMg: 20, syringe })[0].message).toContain("BPC-157");
  });
});

describe("doseForUnits", () => {
  it("turns syringe units back into a dose", () => {
    // 5 mg in 2 mL = 2.5 mg/mL; 10 units = 0.1 mL = 0.25 mg
    expect(doseForUnits(10, 5, 2, "mg")).toBe("0.25");
    expect(doseForUnits(10, 5, 2, "mcg")).toBe("250");
    expect(doseForUnits(1, 5, 3, "mcg")).toBe("16.7");
    expect(doseForUnits(36, 10, 2, "mcg")).toBe("1800");
  });

  it("converts back to the same mark, so dragging to a mark lands on it", () => {
    for (const [vialMg, waterMl] of [[1, 3], [5, 3], [10, 3], [50, 2]])
      for (const unit of ["mcg", "mg"] as const)
        for (const syringe of SYRINGES)
          for (let u = syringe.tickUnits; u <= syringe.capacityMl * 100; u += syringe.tickUnits) {
            const doseMg = toMg(Number(doseForUnits(u, vialMg, waterMl, unit)), unit);
            const r = calculate({ vialMg, waterMl, doseMg, syringe });
            expect(r.between, `${u} units, ${vialMg} mg in ${waterMl} mL, ${unit}`).toBeNull();
          }
  });
});
