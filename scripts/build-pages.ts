// Writes the website's pages, sitemap.xml and robots.txt into dist/ after `vite build`. The pages are the app's own
// React screens, so `npm run pages` first compiles this file with Vite and then runs it from the project folder.
// If the build includes a news feed (dist/news.json), each peptide's page also lists its latest news.

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { PEPTIDES } from "../src/data/peptides";
import { STACKS } from "../src/data/stacks";
import { VIAL_GUIDES } from "../src/data/vialGuides";
import { parseFeed, type NewsItem } from "../src/lib/newsFeed";
import { robots, sitemap } from "../src/lib/sitePages";
import { glossaryPage, helpPages, libraryIndexPage, notFoundPage, peptidePage, setSiteAssets, stackPage, stacksIndexPage, vialGuidePage, vialGuidesIndexPage, withNoScript } from "../src/site/pages";

const DIST = resolve("dist");
const NEWS_PER_PAGE = 5;

async function news(): Promise<NewsItem[]> {
  try {
    return parseFeed(JSON.parse(await readFile(join(DIST, "news.json"), "utf8"))).items;
  } catch {
    return []; // no feed in this build (e.g. local or native builds)
  }
}

/** Where Vite put the stylesheet, the page script and the heading font. Fails loudly: without them pages are unstyled. */
async function findAssets() {
  const manifest = JSON.parse(await readFile(join(DIST, ".vite/manifest.json"), "utf8")) as Record<string, { file: string; css?: string[] }>;
  const css = manifest["index.html"]?.css;
  const script = manifest["src/site/site.ts"]?.file;
  const font = Object.entries(manifest).find(([name]) => name.endsWith("/jost-latin-wght-normal.woff2"))?.[1].file;
  if (!css?.length || !script || !font) throw new Error("[pages] the stylesheet, script or font is missing from dist/.vite/manifest.json");
  return { css, script, font };
}

setSiteAssets(await findAssets());
const items = await news();
const files = new Map<string, string>(Object.entries(helpPages()));

// Store builds are the app and its help pages only: the rest is for people arriving from a search.
if (__FULL__) {
  files.set("peptides/index.html", libraryIndexPage(PEPTIDES));
  for (const p of PEPTIDES) {
    const latest = items.filter((i) => i.kind !== "fiala" && i.peptides.includes(p.id)).slice(0, NEWS_PER_PAGE);
    files.set(`peptides/${p.id}/index.html`, peptidePage(p, PEPTIDES, latest));
  }
  files.set("stacks/index.html", stacksIndexPage());
  for (const st of STACKS) files.set(`stacks/${st.id}/index.html`, stackPage(st));
  files.set("vial-guides/index.html", vialGuidesIndexPage());
  for (const g of VIAL_GUIDES) files.set(`vial-guides/${g.id}/index.html`, vialGuidePage(g));
  files.set("glossary/index.html", glossaryPage());
  files.set("404.html", notFoundPage());
  files.set("index.html", withNoScript(await readFile(join(DIST, "index.html"), "utf8")));
  files.set("sitemap.xml", sitemap(PEPTIDES));
  files.set("robots.txt", robots());
}

for (const [name, text] of files) {
  await mkdir(dirname(join(DIST, name)), { recursive: true });
  await writeFile(join(DIST, name), text);
}
await rm(join(DIST, ".vite"), { recursive: true }); // only needed above
console.log(`[pages] wrote ${files.size} files`);
