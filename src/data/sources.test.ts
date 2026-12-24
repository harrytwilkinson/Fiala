import { describe, expect, it } from "vitest";
import { CHECKED } from "./checked";
import { PEPTIDES, findPeptide } from "./peptides";
import { SOURCED_IDS, sourcesFor } from "./sources";

const ids = PEPTIDES.map((p) => p.id).sort();
const urls = (id: string) => sourcesFor(findPeptide(id)!).map((s) => s.url);

describe("where each entry's facts came from", () => {
  it("every entry has its own sources and the month it was checked, and nothing else does", () => {
    expect([...SOURCED_IDS].sort()).toEqual(ids);
    expect(Object.keys(CHECKED).sort()).toEqual(ids);
  });

  it("every source is a named, secure link, listed once", () => {
    for (const p of PEPTIDES) {
      const list = sourcesFor(p);
      expect(list.length, p.id).toBeGreaterThan(0);
      expect(new Set(list.map((s) => s.url)).size, p.id).toBe(list.length);
      expect(new Set(list.map((s) => s.title)).size, p.id).toBe(list.length);
      for (const s of list) {
        expect(s.title.trim().length, s.url).toBeGreaterThan(5);
        expect(new URL(s.url).protocol, s.url).toBe("https:");
        expect(s.url, p.id).not.toMatch(/\s|utm_|undefined|NaN/);
      }
    }
  });

  it("never gives two different entries' labels the same address", () => {
    const titles = new Map<string, string>();
    for (const p of PEPTIDES)
      for (const s of sourcesFor(p)) {
        if (!/dailymed|accessdata/.test(s.url)) continue;
        const product = s.title.replace(/, the approved form of IGF-1$/, "").replace(/Increlex \((.*)\)/, "$1");
        expect(titles.get(s.url) ?? product, s.url).toBe(product);
        titles.set(s.url, product);
      }
  });

  it("only points at the official sites its shortcuts stand for", () => {
    for (const p of PEPTIDES)
      for (const { url } of sourcesFor(p)) {
        if (url.includes("dailymed")) expect(url).toMatch(/setid=[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
        if (url.includes("pubmed.ncbi")) expect(url).toMatch(/\/\d{6,8}\/$/);
        if (url.includes("pmc.ncbi")) expect(url).toMatch(/\/PMC\d{6,8}\/$/);
        if (url.includes("clinicaltrials.gov")) expect(url).toMatch(/\/NCT\d{8}$/);
        // Never a shop, or a site that sells or promotes peptides.
        expect(new URL(url).hostname).not.toMatch(/peptide|shop|store|buy/);
      }
  });

  it("backs up the wording that entries share", () => {
    for (const p of PEPTIDES.filter((p) => /sight/.test(p.sideEffects.join(" ")))) expect(urls(p.id).join(" "), p.id).toContain("healio.com/news/ophthalmology");
    expect(urls("semaglutide").join(" ")).toContain("gov.uk/drug-safety-update");
    expect(urls("bpc-157").join(" ")).toContain("2026-26219");
    expect(urls("ipamorelin").join(" ")).toContain("2026-25439");
    expect(urls("mgf")).toContain("https://www.wada-ama.org/en/prohibited-list");
    expect(urls("vancomycin").join(" ")).not.toMatch(/wada|healio|federalregister/);
  });
});
