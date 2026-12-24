import { describe, expect, it } from "vitest";
import { backStep, takeBack } from "./back";
import type { Route } from "./router";

const at = (path: string): Route => ({ path: path.split("/").filter(Boolean), query: new URLSearchParams() });

describe("Android's Back button", () => {
  it("goes to the screen before, and only leaves the app from Today", () => {
    expect(backStep(at("library/semaglutide"), true)).toBe("previous");
    expect(backStep(at("tracker"), true)).toBe("previous");
    expect(backStep(at(""), true)).toBe("leave");
    expect(backStep(at(""), false)).toBe("leave");
  });

  it("goes to Today when there is no screen before", () => {
    expect(backStep(at("tracker/vials"), false)).toBe("today");
  });

  it("lets something open over the screen go first", () => {
    let slide = 1;
    const giveBack = takeBack(() => slide-- > 0);
    expect(backStep(at("settings"), true)).toBe("handled");
    expect(backStep(at("settings"), true)).toBe("leave");
    giveBack();
    expect(backStep(at("settings"), true)).toBe("previous");
  });

  it("isn't lost when one handler replaces another", () => {
    const first = takeBack(() => false);
    const second = takeBack(() => true);
    first();
    expect(backStep(at(""), true)).toBe("handled");
    second();
    expect(backStep(at(""), true)).toBe("leave");
  });
});
