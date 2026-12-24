import { expect, it } from "vitest";
import { drawsBehindBars } from "./phone";

it("only recolours Android's status bar icons where the page is drawn behind them", () => {
  const android = (chrome: number) => `Mozilla/5.0 (Linux; Android 16; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/${chrome}.0.0.0 Mobile Safari/537.36`;
  expect(drawsBehindBars("android", android(139))).toBe(false);
  expect(drawsBehindBars("android", android(140))).toBe(true);
  expect(drawsBehindBars("ios", "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15")).toBe(true);
});
