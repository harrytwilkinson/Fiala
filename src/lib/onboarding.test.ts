import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllGlobals());

it("lets people past the welcome screens even when the device won't store anything", async () => {
  const refuse = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse, removeItem: refuse });
  vi.resetModules();
  const { completeOnboarding, hasCompletedOnboarding } = await import("./onboarding");
  expect(hasCompletedOnboarding()).toBe(false);
  completeOnboarding();
  expect(hasCompletedOnboarding()).toBe(true);
});
