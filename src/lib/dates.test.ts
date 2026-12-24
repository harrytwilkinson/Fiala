import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, daysBetween, localDateKey } from "./dates";

describe("calendar days", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("aren't thrown by the clocks changing", () => {
    // In London, 25 October 2026 has 25 hours and 29 March 2026 has 23.
    vi.stubEnv("TZ", "Europe/London");
    expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(-60);
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(addDays("2026-10-24", 2)).toBe("2026-10-26");
    expect(addDays("2026-03-30", -2)).toBe("2026-03-28");
  });

  it("are the ones on the user's own clock", () => {
    vi.stubEnv("TZ", "America/New_York");
    expect(localDateKey(new Date("2026-12-02T04:30:00.000Z"))).toBe("2026-12-01");
  });
});
