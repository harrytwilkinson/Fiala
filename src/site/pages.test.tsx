import { describe, expect, it } from "vitest";
import { CHECKED, checkedIn } from "../data/checked";
import { sourcesFor } from "../data/sources";
import { GLOSSARY } from "../data/glossary";
import { CATEGORIES, PEPTIDES, type Peptide } from "../data/peptides";
import { SEQUENCES } from "../data/sequences";
import { STACKS } from "../data/stacks";
import { VIAL_GUIDES } from "../data/vialGuides";
import { href } from "../lib/router";
import { slug, sitemap } from "../lib/sitePages";
import privacyText from "./help/privacy.html?raw";
import supportText from "./help/support.html?raw";
import { glossaryPage, helpPages, helpText, libraryIndexPage, notFoundPage, peptidePage, stackPage, stacksIndexPage, vialGuidePage, vialGuidesIndexPage, withNoScript } from "./pages";

const library = libraryIndexPage(PEPTIDES);
/** Every page, by its path from the site root. */
const site = new Map<string, string>([
  ["peptides/", library],
  ...PEPTIDES.map((p) => [`peptides/${p.id}/`, peptidePage(p, PEPTIDES)] as const),
  ["stacks/", stacksIndexPage()],
  ...STACKS.map((s) => [`stacks/${s.id}/`, stackPage(s)] as const),
  ["vial-guides/", vialGuidesIndexPage()],
  ...VIAL_GUIDES.map((g) => [`vial-guides/${g.id}/`, vialGuidePage(g)] as const),
  ["glossary/", glossaryPage()],
  ...Object.entries(helpPages()),
]);
const text = (html: string) => html.replace(/&quot;/g, '"').replace(/&#(?:39|x27);/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const links = (html: string) => [...html.matchAll(/<a [^>]*?href="([^"]*)"/g)].map((m) => text(m[1]));

describe("the website's pages", () => {
  it("each have their own address, a useful description and one heading", () => {
    for (const [path, html] of site) {
      expect(html, path).toContain(`<link rel="canonical" href="https://getfiala.com/${path}" />`);
      expect(html.match(/<h1[ >]/g), path).toHaveLength(1);
      const description = text(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "");
      expect(description.length, path).toBeGreaterThan(40);
      expect(description.length, path).toBeLessThanOrEqual(160);
      for (const [, json] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) expect(JSON.parse(json)["@context"]).toBe("https://schema.org");
    }
    const titles = [...site.values()].map((h) => h.match(/<title>(.*?)<\/title>/)?.[1]);
    expect(new Set(titles).size).toBe(site.size);
  });

  it("only link to pages that exist, or into the app", () => {
    for (const [path, html] of site) {
      for (const link of links(html)) {
        if (/^(https:|mailto:)/.test(link)) continue;
        const url = new URL(link, `https://getfiala.com/${path}`);
        const target = url.pathname.slice(1);
        if (target === "") continue; // the app
        expect(site.has(target), `${path} links to ${link}`).toBe(true);
        if (url.hash && url.hash !== "#all") expect(site.get(target), `${path} links to ${link}`).toContain(`id="${url.hash.slice(1)}"`);
      }
    }
  });

  it("can all be reached by following links, and are all in the sitemap", () => {
    const seen = new Set(["peptides/"]);
    for (const path of seen) {
      for (const link of links(site.get(path)!)) {
        const url = new URL(link, `https://getfiala.com/${path}`);
        if (url.host === "getfiala.com" && url.pathname !== "/") seen.add(url.pathname.slice(1));
      }
    }
    const map = sitemap(PEPTIDES);
    for (const path of site.keys()) {
      expect(seen.has(path), path).toBe(true);
      expect(map).toContain(`<loc>https://getfiala.com/${path}</loc>`);
    }
  });

  it("use the app's stylesheet and share card, and load nothing from anywhere else", () => {
    for (const [path, html] of site) {
      const root = "../".repeat(path.split("/").length - 1) || "./";
      expect(html, path).toContain(`<link rel="stylesheet" href="${root}assets/app.css" />`);
      expect(html, path).not.toContain("<style");
      expect(html).toContain('<meta property="og:image" content="https://getfiala.com/og-image.png" />');
      expect(html, path).not.toMatch(/<(script|img|iframe)[^>]* src="(https?:)?\/\//);
    }
  });

  it("leave the app's own links alone afterwards", () => {
    expect(href("library/bpc-157")).toBe("#/library/bpc-157");
  });
});

describe("peptide pages", () => {
  it("carry the full entry, its sequence where known, and a way into the app", () => {
    for (const p of PEPTIDES) {
      const html = text(site.get(`peptides/${p.id}/`)!);
      for (const part of [p.summary, p.mechanism, p.evidence, p.regulatory, ...p.commonUses, ...p.sideEffects, ...p.avoidIf]) expect(html, p.id).toContain(part);
      expect(html).toContain(`href="../../#/library/${p.id}"`);
      expect(html.includes(`<code>${SEQUENCES[p.id]?.seq}</code>`), p.id).toBe(p.id in SEQUENCES);
    }
  });

  it("never let content break out of the markup", () => {
    const evil: Peptide = { ...PEPTIDES[0], id: "x", name: `<script>alert(1)</script>`, summary: `"><img src=x>` };
    const html = peptidePage(evil, [evil]);
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("<img src=x>");
    expect(html).toContain("&quot;&gt;&lt;img src=x&gt;");
  });

  it("list the latest news when there is some", () => {
    const html = peptidePage(PEPTIDES[0], PEPTIDES, [
      { id: "n", kind: "research", title: "A new study", url: "https://pubmed.ncbi.nlm.nih.gov/1/", source: "PubMed · J", date: "2026-10-01", peptides: [PEPTIDES[0].id], label: "Review" },
    ]);
    expect(html).toContain("A new study");
    expect(html).toContain("Latest research &amp; news");
    expect(site.get(`peptides/${PEPTIDES[0].id}/`)).not.toContain("Latest research");
  });
});

describe("how the library is written and checked", () => {
  it("every entry lists its sources, says when it was checked and where to read more", () => {
    expect(checkedIn("semaglutide")).toBe("December 2026");
    for (const p of PEPTIDES) {
      const html = site.get(`peptides/${p.id}/`)!;
      expect(html, p.id).toContain('href="../../library-checks.html"');
      expect(html, p.id).toContain(`Main facts last checked in ${checkedIn(p.id)} against outside sources, including these.`);
      expect(html, p.id).toContain(`"lastReviewed":"${CHECKED[p.id]}"`);
      expect(html, p.id).not.toMatch(/Loading the sources|sources couldn't load/);
      for (const s of sourcesFor(p)) expect(links(html), p.id).toContain(s.url);
      expect(html, p.id).toContain('"citation":[{"@type":"CreativeWork","name":"');
    }
  });

  it("gives the real count, and says no clinician has reviewed it", () => {
    const html = site.get("library-checks.html")!;
    expect(html).toContain(`all ${PEPTIDES.length} entries against outside sources`);
    expect(html).toContain("No doctor or pharmacist has reviewed it yet");
    expect(html).not.toMatch(/\{(checked|entries)\}/);
  });
});

describe("pages for when something is missing", () => {
  it("a wrong address gets a page whose links work from any depth, and which search engines skip", () => {
    const html = notFoundPage();
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).not.toContain('rel="canonical"');
    for (const [, path] of html.matchAll(/(?:href|src)="([^"]*)"/g)) expect(path).toMatch(/^(\/|https:)/);
    for (const link of links(html).filter((l) => l.startsWith("/") && !l.startsWith("/#") && l !== "/")) expect(site.has(link.slice(1)), link).toBe(true);
  });

  it("the app's page has something to read without JavaScript", () => {
    const html = withNoScript('<body>\n    <div id="root"></div>\n  </body>');
    expect(html).toMatch(/<div id="root"><\/div>\s*<noscript>[\s\S]*needs JavaScript[\s\S]*<\/noscript>/);
    for (const link of links(html)) expect(site.has(link.replace("./", "")), link).toBe(true);
    expect(() => withNoScript("<body></body>")).toThrow();
  });
});

describe("the library and glossary pages", () => {
  it("give every category a place to jump to, and every row what the search needs", () => {
    for (const c of CATEGORIES) expect(library).toContain(`id="${slug(c)}"`);
    const rows = [...library.matchAll(/data-find="([^"]*)"/g)].map((m) => JSON.parse(text(m[1])).name);
    expect(rows.sort()).toEqual(PEPTIDES.map((p) => p.name).sort());
    for (const t of GLOSSARY) expect(site.get("glossary/")).toContain(`id="${t.id}"`);
  });
});

describe("vial guide pages", () => {
  it("never put an approval badge on a powder vial, and say what to do after taking too much", () => {
    for (const g of VIAL_GUIDES) {
      const html = text(site.get(`vial-guides/${g.id}/`)!);
      expect(html, g.id).not.toMatch(/badge-approved/);
      expect(html.includes("covers the licensed medicine, not powder vials sold online"), g.id).toBe(/^approved/.test(g.peptide.status));
      expect(html, g.id).toContain("Taken too much?");
      expect(html, g.id).toContain("new, sterile syringe and needle for every dose");
    }
    expect(text(site.get("vial-guides/tesamorelin-2mg/")!)).toContain("Prescribed tesamorelin (Egrifta) has its own instructions");
  });

  it("show the simulator with an empty dose: a guide never suggests one", () => {
    for (const g of VIAL_GUIDES) {
      const html = site.get(`vial-guides/${g.id}/`)!;
      const island = /data-island="vial" data-props="([^"]*)"/.exec(html);
      expect(JSON.parse(text(island![1]))).toEqual({ peptideId: g.peptide.id, vialMg: g.vialMg });
      const dose = /<input [^>]*aria-label="Prescribed dose per injection[^>]*>/.exec(html)?.[0];
      expect(dose, g.id).toContain('value=""');
      expect(html).toContain("Mixing table");
      expect(html).toContain(`href="../../#/guides/${g.id}"`);
    }
  });

  it("ask for tips on the website only: app stores want those paid through them", () => {
    expect(site.get("support.html")).toContain("buymeacoffee.com");
    const store = helpText(supportText, { converter: true, plus: false, website: false, visits: false });
    expect(store).not.toMatch(/coffee|tip\b|Support Fiala/i);
    expect(store).toContain("How does the converter work?");
    expect(store).not.toMatch(/website|browser|home screen, tap the|Install app/i); // no use inside an app
    expect(store).toContain("support@getfiala.com");
    expect(helpText(supportText, { converter: false, plus: false, website: false, visits: false })).not.toMatch(/converter|coffee|<!--/i);
  });

  it("mention visit counts only while visits are counted", () => {
    const has = { converter: true, plus: true, website: true };
    expect(helpText(privacyText, { ...has, visits: true })).toMatch(/counts visits anonymously[\s\S]*Cloudflare/);
    expect(helpText(privacyText, { ...has, visits: false })).not.toMatch(/visits|Cloudflare Web Analytics|<!--/i);
    expect(site.get("privacy.html")).not.toMatch(/<!--/);
  });

  it("mention Fiala Plus only where it can be bought", () => {
    for (const text of [supportText, privacyText]) {
      expect(helpText(text, { converter: true, plus: true, website: true, visits: false })).toMatch(/Fiala Plus/);
      expect(helpText(text, { converter: true, plus: false, website: false, visits: false })).not.toMatch(/\bPlus\b|unlock code|Stripe|terms\.html|coffee|<!--/i);
    }
  });
});
