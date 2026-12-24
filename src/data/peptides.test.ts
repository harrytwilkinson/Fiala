import { describe, expect, it } from "vitest";
import { evidenceLinks } from "../lib/evidenceLinks";
import { sitemap } from "../lib/sitePages";
import { GLOSSARY, sortedGlossary } from "./glossary";
import { CATEGORIES, PEPTIDES, findPeptide } from "./peptides";
import { US_COMPOUNDING_ALLOWED, US_COMPOUNDING_REFUSED } from "./warnings";

describe("peptide library", () => {
  it("has unique, URL-safe ids", () => {
    const ids = PEPTIDES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it("has every section filled in for every entry", () => {
    for (const p of PEPTIDES) {
      expect(p.name, p.id).not.toBe("");
      expect(p.summary, p.id).not.toBe("");
      expect(p.mechanism, p.id).not.toBe("");
      expect(p.evidence, p.id).not.toBe("");
      expect(p.regulatory, p.id).not.toBe("");
      expect(p.commonUses.length, p.id).toBeGreaterThan(0);
      expect(p.sideEffects.length, p.id).toBeGreaterThan(0);
    }
  });

  it("lists every used category exactly once", () => {
    const used = new Set(PEPTIDES.map((p) => p.category));
    expect(new Set(CATEGORIES)).toEqual(used);
  });

  it("looks peptides up by id", () => {
    expect(findPeptide("bpc-157")?.name).toBe("BPC-157");
    expect(findPeptide("nope")).toBeUndefined();
  });
});

describe("library depth", () => {
  it("gives every entry how it's taken, its half-life and who should avoid it", () => {
    for (const p of PEPTIDES) {
      expect(p.route.trim(), p.id).not.toBe("");
      expect(p.halfLife.trim(), p.id).not.toBe("");
      expect(p.avoidIf.length, p.id).toBeGreaterThan(0);
    }
  });

  it("builds evidence searches, with label links only for approved medicines", () => {
    const bpc = evidenceLinks(findPeptide("bpc-157")!);
    expect(bpc.map((l) => l.label)).toEqual(["Reviews on PubMed", "Clinical trials on PubMed", "ClinicalTrials.gov"]);
    expect(bpc[0].url).toBe("https://pubmed.ncbi.nlm.nih.gov/?term=BPC-157&filter=pubt.review");
    expect(evidenceLinks(findPeptide("mgf")!)[2].url).toBe("https://clinicaltrials.gov/search?intr=mechano%20growth%20factor");
    expect(evidenceLinks(findPeptide("semaglutide")!)).toHaveLength(5);
    // Semax is approved in Russia, so there's no US label to link to.
    expect(evidenceLinks(findPeptide("semax")!).map((l) => l.label)).not.toContain("Prescribing information (DailyMed, US)");
  });

  it("has a glossary with unique, URL-safe ids", () => {
    const ids = GLOSSARY.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
    expect(sortedGlossary()[0].term).toBe("Agonist");
    expect(sitemap(PEPTIDES)).toContain("<loc>https://getfiala.com/glossary/</loc>");
  });

  it("never says a peptide is in trials when its own text says they failed or stopped", () => {
    const over = PEPTIDES.filter((p) => p.status === "investigational" && /found no benefit|showed no benefit|stopped for futility|was stopped in|trial failed/i.test(p.evidence + p.summary));
    expect(over.map((p) => p.id)).toEqual([]);
    for (const id of ["davunetide", "selepressin", "balixafortide", "larazotide"]) expect(findPeptide(id)!.status, id).toBe("ended");
  });

  it("gives the current US compounding position, the same way for each peptide it covers", () => {
    const having = (text: string) => PEPTIDES.filter((p) => p.regulatory.includes(text)).map((p) => p.id).sort();
    expect(having(US_COMPOUNDING_ALLOWED)).toEqual(["bpc-157", "epitalon", "kpv", "mots-c", "semax", "tb-500"]);
    expect(having(US_COMPOUNDING_REFUSED)).toEqual(["aod-9604", "cjc-1295", "ipamorelin", "kisspeptin-10", "mk-677", "thymosin-alpha-1"]);
    expect(PEPTIDES.filter((p) => /no final decision had been published/.test(p.regulatory))).toEqual([]);
  });

  it("names the sports ban on every growth hormone peptide WADA lists", () => {
    for (const id of ["aod-9604", "fragment-176-191", "tesamorelin", "sermorelin", "cjc-1295", "ipamorelin", "hexarelin", "ghrp-2", "ghrp-6", "mk-677", "kisspeptin-10"]) {
      const p = findPeptide(id)!;
      expect(p.regulatory, id).toContain("by WADA");
      expect(p.avoidIf.join(" "), id).toContain("prohibited by WADA");
    }
  });

  it("warns about sudden sight loss on everything that acts on GLP-1", () => {
    const glp1 = ["semaglutide", "tirzepatide", "liraglutide", "dulaglutide", "exenatide", "lixisenatide", "albiglutide", "retatrutide", "mazdutide", "survodutide", "amycretin", "efpeglenatide", "pemvidutide", "cagrilintide"];
    for (const id of glp1) expect(findPeptide(id)!.sideEffects.join(" "), id).toMatch(/sight.*Get urgent medical help/);
    // Nothing new that acts on GLP-1 slips in without it.
    const others = PEPTIDES.filter((p) => !glp1.includes(p.id) && /GLP-1 (receptor agonist|medicine|analogue)/i.test(p.summary));
    expect(others.map((p) => p.id).filter((id) => id !== "petrelintide")).toEqual([]);
  });
});
