// @vitest-environment node
// Builds each flavour for real (nothing is written to disk) and checks which screens end up in it.
import { build, type Rolldown } from "vite";
import { describe, expect, it } from "vitest";

const CONVERTER = "pages/CalculatorPage.tsx";
// Tied to named drugs, so never in an app store build.
const NAMED_DRUG_TOOLS = [
  "pages/VialGuidesPage.tsx",
  "pages/VialGuideRoute.tsx",
  "pages/VialGuidePage.tsx",
  "pages/MixingPage.tsx",
  "pages/TitrationPage.tsx",
  "components/BlendConverter.tsx",
  "components/VialSimulator.tsx",
  "data/vialGuides.ts",
];

/** The source files that still have code in the built app. */
async function filesIn(mode: string): Promise<string[]> {
  const result = (await build({ mode, logLevel: "silent", build: { write: false } })) as Rolldown.RolldownOutput;
  return result.output.flatMap((o) => (o.type === "chunk" ? Object.entries(o.modules).filter(([, m]) => m.renderedLength > 0).map(([id]) => id) : []));
}

const has = (files: string[], name: string) => files.some((f) => f.endsWith(`/src/${name}`));

describe("build flavours", () => {
  it("the website has every tool", async () => {
    const files = await filesIn("production");
    for (const name of [CONVERTER, ...NAMED_DRUG_TOOLS]) expect(has(files, name), name).toBe(true);
  }, 60_000);

  it("the app store build has the converter, and nothing tied to a named drug", async () => {
    const files = await filesIn("store");
    expect(has(files, CONVERTER)).toBe(true);
    expect(NAMED_DRUG_TOOLS.filter((name) => has(files, name))).toEqual([]);
  }, 60_000);

  it("the fallback build has neither", async () => {
    const files = await filesIn("no-converter");
    expect([CONVERTER, ...NAMED_DRUG_TOOLS].filter((name) => has(files, name))).toEqual([]);
  }, 60_000);
});
