// Titles, descriptions, the sitemap and robots.txt for the website's pages (getfiala.com/peptides/ and so on).
// The app itself uses hash URLs (#/library/...), which search engines don't index, so the website's plain pages
// are what people find in search. Their contents are in src/site/pages.tsx.

import type { Peptide } from "../data/peptides.ts";
import { STACKS } from "../data/stacks.ts";
import { VIAL_GUIDES } from "../data/vialGuides.ts";
import { SITE_URL, peptidePageUrl, stackPageUrl, vialGuidePageUrl } from "./site.ts";

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Trim to a search-snippet-sized description on a word boundary. */
export function metaDescription(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.]$/, "")}…`;
}

/** Google shows roughly the first 60 characters of a title, so use the fullest wording that fits. */
export function peptideTitle(p: Peptide, max = 60): string {
  // One short brand name helps searchers ("Semaglutide (Ozempic)"); long descriptive aliases don't.
  const alias = p.aliases.find((a) => a.length <= 16 && !a.includes("("));
  const names = alias ? [`${p.name} (${alias})`, p.name] : [p.name];
  const tails = [": uses, side effects & evidence · Fiala", ": uses & side effects · Fiala", " · Fiala"];
  for (const tail of tails) for (const name of names) if ((name + tail).length <= max) return name + tail;
  return p.name;
}

/** The next few entries in the category, wrapping round, so every page is linked from several others. */
export function relatedPeptides(p: Peptide, all: Peptide[], count = 6): Peptide[] {
  const peers = all.filter((o) => o.category === p.category).sort((a, b) => a.name.localeCompare(b.name));
  const i = peers.findIndex((o) => o.id === p.id);
  return [...peers.slice(i + 1), ...peers.slice(0, Math.max(i, 0))].slice(0, count);
}

/** A category's place on the library page, e.g. "tissue-repair". */
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function sitemap(all: Peptide[]): string {
  const urls = [
    `${SITE_URL}/`,
    `${SITE_URL}/peptides/`,
    ...all.map((p) => peptidePageUrl(p.id)),
    `${SITE_URL}/stacks/`,
    ...STACKS.map((st) => stackPageUrl(st.id)),
    `${SITE_URL}/vial-guides/`,
    ...VIAL_GUIDES.map((g) => vialGuidePageUrl(g.id)),
    `${SITE_URL}/glossary/`,
    `${SITE_URL}/library-checks.html`,
    `${SITE_URL}/support.html`,
    `${SITE_URL}/privacy.html`,
    `${SITE_URL}/terms.html`,
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join("\n")}
</urlset>
`;
}

export const robots = () => `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
