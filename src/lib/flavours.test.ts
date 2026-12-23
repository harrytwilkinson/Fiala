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

/** The built app: the source files that still have code in it, and that code. */
async function built(mode: string): Promise<{ files: string[]; code: string }> {
  const result = (await build({ mode, logLevel: "silent", build: { write: false } })) as Rolldown.RolldownOutput;
  const chunks = result.output.filter((o) => o.type === "chunk");
  return {
    files: chunks.flatMap((c) => Object.entries(c.modules).filter(([, m]) => m.renderedLength > 0).map(([id]) => id)),
    code: chunks.map((c) => c.code).join("\n"),
  };
}

// App stores want tips paid through them, so the link is for the website only.
const TIPS = "buymeacoffee";

const has = (files: string[], name: string) => files.some((f) => f.endsWith(`/src/${name}`));

describe("build flavours", () => {
  it("the website has every tool", async () => {
    const { files, code } = await built("production");
    expect(code).toContain(TIPS);
    for (const name of [CONVERTER, ...NAMED_DRUG_TOOLS]) expect(has(files, name), name).toBe(true);
  }, 60_000);

  it("the app store build has the converter, and nothing tied to a named drug", async () => {
    const { files, code } = await built("store");
    expect(code).not.toContain(TIPS);
    expect(has(files, CONVERTER)).toBe(true);
    expect(NAMED_DRUG_TOOLS.filter((name) => has(files, name))).toEqual([]);
  }, 60_000);

  it("the fallback build has neither", async () => {
    const { files, code } = await built("no-converter");
    expect(code).not.toContain(TIPS);
    expect([CONVERTER, ...NAMED_DRUG_TOOLS].filter((name) => has(files, name))).toEqual([]);
  }, 60_000);
});
