import { describe, expect, it } from "vitest";
import { PEPTIDES } from "../data/peptides";
import { esc, metaDescription, peptideTitle, relatedPeptides } from "./sitePages";

describe("website titles and descriptions", () => {
  it("escapes HTML", () => {
    expect(esc(`<b>"A" & 'B'</b>`)).toBe("&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;/b&gt;");
  });

  it("trims descriptions on a word boundary", () => {
    const d = metaDescription("word ".repeat(60), 40);
    expect(d.length).toBeLessThanOrEqual(40);
    expect(d.endsWith("word…")).toBe(true);
    expect(metaDescription("Short and sweet.")).toBe("Short and sweet.");
  });

  it("keeps every title short enough for search results, and unique", () => {
    const titles = PEPTIDES.map((p) => peptideTitle(p));
    for (const [i, t] of titles.entries()) {
      expect(t.length, t).toBeLessThanOrEqual(60);
      expect(t.startsWith(PEPTIDES[i].name)).toBe(true);
    }
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("links every peptide from at least one other peptide page in its category", () => {
    const linked = new Set(PEPTIDES.flatMap((p) => relatedPeptides(p, PEPTIDES).map((o) => o.id)));
    for (const p of PEPTIDES) {
      const peers = PEPTIDES.filter((o) => o.category === p.category);
      if (peers.length > 1) expect(linked.has(p.id), p.id).toBe(true);
      expect(relatedPeptides(p, PEPTIDES)).not.toContain(p);
    }
  });
});
