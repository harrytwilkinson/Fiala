// Renders the static, search-engine-friendly library pages (getfiala.com/peptides/...),
// the sitemap and robots.txt. The app itself uses hash URLs (#/library/...), which
// search engines don't index, so these plain HTML pages are what people find in search.
// Pure functions only: scripts/build-pages.ts does the file writing.

import { CATEGORIES, STATUS_LABEL, type Peptide } from "../data/peptides.ts";
import { sortedGlossary } from "../data/glossary.ts";
import { evidenceLinks } from "./evidenceLinks.ts";
import { KIND_LABEL, type NewsItem } from "./newsFeed.ts";
import { BLEND_LABEL_NOTE, STACKS, STACK_KIND_LABEL, componentName, stacksWith, type Stack } from "../data/stacks.ts";
import { SHARE_IMAGE, SITE_URL, SUPPORT_URL, analyticsTag, peptidePageUrl, stackPageUrl, vialGuidePageUrl } from "./site.ts";
import { VIAL_GUIDES, guidesFor, vialLabel } from "../data/vialGuides.ts";
import { CLASS_LABEL, RESIDUE_CLASS, SEQUENCES, type PeptideSequence, type ResidueClass } from "../data/sequences.ts";
import { STAGE_LABEL, researchStage } from "../data/researchStage.ts";

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Trim to a search-snippet-sized description on a word boundary. */
export function metaDescription(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.]$/, "")}…`;
}

/** Same fonts as the app, copied into dist/fonts/ by scripts/build-pages.ts. Latin only to keep pages light. */
export const FONT_FILES = [
  ["@fontsource-variable/jost/files/jost-latin-wght-normal.woff2", "jost.woff2"],
  ["@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2", "ibm-plex-sans-400.woff2"],
  ["@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2", "ibm-plex-sans-600.woff2"],
  ["@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2", "ibm-plex-mono-500.woff2"],
] as const;

function fontFaces(root: string): string {
  const face = (family: string, file: string, weight: string) =>
    `@font-face{font-family:"${family}";src:url(${root}fonts/${file}) format("woff2");font-weight:${weight};font-display:swap}`;
  return face("Jost", "jost.woff2", "100 900") + face("IBM Plex Sans", "ibm-plex-sans-400.woff2", "400") + face("IBM Plex Sans", "ibm-plex-sans-600.woff2", "600") + face("IBM Plex Mono", "ibm-plex-mono-500.woff2", "500") + "\n";
}

const STYLE = `
:root{--bg:#e4e9e8;--surface:#fafbfb;--text:#0e1717;--muted:#50605d;--dim:#52615e;--border:#bfc9c7;--line:rgba(14,23,23,.12);--accent:#076d62;--on-accent:#fff;--accent-soft:#d6e2e0;--amber:#c9620a;--warn-text:#994606;--error:#b3261e;--fill:#0fa797;--glow:rgba(10,127,114,.16);--t-approved:#076d62;--t-elsewhere:#2a59b4;--t-trial:#944505;--t-supplement:#6d3fa5;--r-hydrophobic:#835700;--r-polar:#0a6d60;--r-positive:#2a59b4;--r-negative:#a93222;--r-special:#50605d;--r-modified:#6d3fa5;--fd:"Jost","Avenir Next","Segoe UI",system-ui,sans-serif;--fb:"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--fm:"IBM Plex Mono",ui-monospace,Menlo,monospace;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#070b0c;--surface:#0f1819;--text:#e7efed;--muted:#9baca9;--dim:#80908b;--border:#2a3534;--line:rgba(231,239,237,.1);--accent:#7cf5e0;--on-accent:#04201c;--accent-soft:#142524;--amber:#ffb454;--warn-text:#ffb454;--error:#ff8a80;--fill:#2dd4bf;--glow:rgba(124,245,224,.2);--t-approved:#7cf5e0;--t-elsewhere:#8db4f7;--t-trial:#ffb454;--t-supplement:#c9a3ea;--r-hydrophobic:#e8b84a;--r-polar:#5fd9c6;--r-positive:#8db4f7;--r-negative:#ff8f84;--r-special:#aebbb8;--r-modified:#c9a3ea;color-scheme:dark}}
*{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body{margin:0;background:radial-gradient(40rem 22rem at 50% -8%,var(--glow),transparent 64%) no-repeat,var(--bg);color:var(--text);font:16px/1.6 var(--fb);-webkit-font-smoothing:antialiased}
main{max-width:680px;margin:0 auto;padding:max(1rem,env(safe-area-inset-top)) 16px 3rem}
a{color:var(--accent);text-underline-offset:.18em}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.top{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:1.1rem}
.brand{display:inline-flex;align-items:center;gap:.55rem;text-decoration:none;color:var(--text);min-height:44px}
.brand img{width:30px;height:30px;border-radius:8px}
.brand span{font:400 1.45rem var(--fd)}
.top nav{display:flex;gap:1.1rem}
.top nav a{display:inline-flex;align-items:center;min-height:44px}
.top nav a,.crumbs,.card>h2,.cat,.spec dt,thead th,.sim label>span,.badge,.button,.count{font-family:var(--fm);font-weight:500;letter-spacing:.1em;text-transform:uppercase}
.top nav a{font-size:.7rem;color:var(--muted);text-decoration:none}
.crumbs{font-size:.68rem;color:var(--dim);margin:0 0 .35rem}
.crumbs a{color:var(--dim)}
h1,h2,h3{font-family:var(--fd);text-wrap:balance}
h1{font-size:clamp(2.1rem,8vw,2.9rem);font-weight:300;line-height:1.05;letter-spacing:-.01em;margin:.1rem 0 .4rem}
h2{font-size:1.35rem;font-weight:400;margin:0 0 .5rem}
h3{font-size:1.12rem;font-weight:400;line-height:1.3;margin:1.1rem 0 .2rem}
p{margin:.35rem 0 .75rem}
strong{font-weight:600}
.muted{color:var(--muted)}
.lead{font-size:1.08rem}
.badges{display:flex;gap:.4rem;flex-wrap:wrap;margin:.6rem 0 .8rem}
.badge{font-size:.66rem;letter-spacing:.08em;padding:.2rem .45rem;border-radius:4px;border:1px solid currentColor;color:var(--muted)}
.s-approved,.s-cosmetic{color:var(--t-approved)}.s-approved-elsewhere{color:var(--t-elsewhere)}.s-investigational{color:var(--t-trial)}.s-supplement{color:var(--t-supplement)}
.card{margin:1.9rem 0}
.card>h2,.cat{display:flex;align-items:center;gap:.7rem;font-size:.72rem;line-height:1.4;color:var(--dim);margin:0 0 .6rem}
.card>h2::after,.cat::after{content:"";flex:1;min-width:1rem;height:1px;background:var(--line)}
.card>h2 a{font:400 1.35rem var(--fd);letter-spacing:0;text-transform:none;color:var(--text)}
.card ul,.card ol{margin:.25rem 0;padding-left:1.2rem}
.card li{margin:.25rem 0}
.sim,.cta,.warn{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:1rem 1.1rem}
.cta h2{display:block;font:400 1.35rem var(--fd);letter-spacing:0;text-transform:none;color:var(--text)}
.cta h2::after{display:none}
.button{display:inline-block;font-size:.74rem;background:var(--accent);color:var(--on-accent);text-decoration:none;padding:.95rem 1.25rem;border-radius:999px;margin:.4rem .4rem 0 0}
.button.secondary{background:none;color:var(--text);border:1px solid var(--border)}
.warn{border-left:2px solid var(--amber);border-radius:0 12px 12px 0;color:var(--text);font-size:.95rem}
.news li{margin:.5rem 0}
.news small{color:var(--muted)}
.spec{margin:0}
.spec>div{display:flex;align-items:baseline;gap:.5rem;padding:.5rem 0}
.spec dt{flex:1;display:flex;gap:.5rem;align-items:baseline;font-size:.68rem;color:var(--dim);white-space:nowrap}
.spec dt::after{content:"";flex:1;min-width:1rem;border-bottom:1px dotted var(--border);transform:translateY(-3px)}
.spec dd{margin:0;font-size:.95rem;line-height:1.45;text-align:right;max-width:62%}
.bars{display:inline-flex;gap:2px;vertical-align:middle;margin-right:.5rem}
.bars i{width:9px;height:3px;border-radius:1px;background:var(--border)}
.bars i.on{background:var(--text)}
.dial{margin:0 0 1rem}
.dial svg{display:block;width:100%;max-width:350px;margin:0 auto;overflow:visible}
.dial .track{fill:none;stroke:var(--line)}.dial .tick{stroke:var(--muted);stroke-width:.7;opacity:.7}
.dial text{text-anchor:middle;dominant-baseline:central;font-family:var(--fm);font-weight:500}
.dial .num{font-size:8px;fill:var(--muted)}
.dial .bead circle{fill:var(--surface);stroke:var(--res)}.dial .bead text{font-size:9px;fill:var(--res)}
.dial .n{font:200 58px var(--fd);fill:var(--text)}.dial .of{font-size:10px;letter-spacing:.12em;fill:var(--dim)}
.r-hydrophobic{--res:var(--r-hydrophobic)}.r-polar{--res:var(--r-polar)}.r-positive{--res:var(--r-positive)}.r-negative{--res:var(--r-negative)}.r-special{--res:var(--r-special)}.r-modified{--res:var(--r-modified)}
.key{display:flex;flex-wrap:wrap;justify-content:center;gap:.3rem .9rem;list-style:none;margin:.7rem 0 0;padding:0;font:400 .74rem var(--fm);color:var(--muted)}
.key i{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--res);margin-right:.4rem}
.dial figcaption{margin-top:.8rem;font-size:.92rem;color:var(--muted)}
.dial code{font:400 .8rem var(--fm);overflow-wrap:anywhere;color:var(--text)}
.grid{list-style:none;padding:0;margin:0}
.grid li{border-bottom:1px solid var(--line)}
.grid a{display:block;text-decoration:none;color:inherit;padding:.8rem 0}
.grid strong{font:400 1.2rem/1.25 var(--fd);color:var(--text)}
.grid a:hover strong{color:var(--accent)}
.grid span{display:block;font-size:.9rem;line-height:1.45;color:var(--muted)}
.grid .aka{display:inline;font-size:.85rem}
.cat{margin:2.2rem 0 .2rem;scroll-margin-top:1rem}
.find{margin:1.2rem 0 0}
.find label{display:block;font:500 .72rem var(--fm);letter-spacing:.1em;text-transform:uppercase;color:var(--dim);margin-bottom:.35rem}
.find input{width:100%;font:inherit;padding:.8rem 1rem;border:1px solid var(--border);border-radius:12px;background:var(--surface);color:var(--text)}
.count{font-size:.7rem;color:var(--dim);min-height:1.4em;margin:.5rem 0 0}
[hidden]{display:none!important}
table{width:100%;border-collapse:collapse;font-size:.95rem}
th,td{text-align:left;padding:.55rem .25rem;border-bottom:1px solid var(--line)}
thead th{font-size:.66rem;letter-spacing:.06em;color:var(--dim)}
td{font-variant-numeric:tabular-nums}
.sim label{display:block;margin:.8rem 0}
.sim label>span:first-child{display:block;font-size:.68rem;color:var(--dim);margin-bottom:.25rem}
.sim label>.row{font:inherit;letter-spacing:0;text-transform:none}
.sim input,.sim select{font:inherit;padding:.6rem .75rem;border:1px solid var(--border);border-radius:10px;background:var(--bg);color:var(--text);max-width:100%;min-height:44px}
.sim .row{display:flex;gap:.5rem;flex-wrap:wrap}
.big{font:200 3.6rem/1 var(--fd);color:var(--text);font-variant-numeric:tabular-nums;margin:.25rem 0}
.big small{font:400 1rem var(--fm);color:var(--muted)}
.syr{width:100%;max-width:420px;display:block;margin:.5rem 0}
.syr .barrel{fill:none;stroke:var(--text);stroke-width:1.2}.syr .liquid{fill:var(--fill);opacity:.7}.syr .liquid.over{fill:var(--error)}.syr .tick{stroke:var(--text);stroke-width:1}.syr text{fill:var(--muted);font-family:var(--fm);font-size:9px}.syr .rod{fill:var(--muted)}
.warnings{color:var(--warn-text);border-left:2px solid var(--amber);padding:.3rem .5rem .3rem 1.6rem!important;margin:.5rem 0}
.chips{display:flex;gap:.45rem;flex-wrap:wrap;list-style:none;padding:0!important;margin:.5rem 0}
.chips li{margin:0!important}
.swipe{flex-wrap:nowrap;overflow-x:auto;margin:.9rem -16px;padding:4px 16px!important;scrollbar-width:none}.swipe::-webkit-scrollbar{display:none}.swipe a{white-space:nowrap}
@media (min-width:720px){.swipe{flex-wrap:wrap;margin:.9rem 0;padding:0!important}}
.chips a{display:inline-flex;align-items:center;min-height:40px;font-size:.92rem;border:1px solid var(--border);border-radius:999px;padding:.25rem .95rem;text-decoration:none;color:var(--text)}
.chips a:hover{border-color:var(--accent);color:var(--accent)}
footer{margin-top:3rem;padding-top:1rem;border-top:1px solid var(--line);font-size:.88rem;color:var(--muted)}
footer a{color:var(--muted);display:inline-block;padding:.3rem 0}
@media print{:root{--bg:#fff;--surface:#fff;--text:#000;--muted:#333;--dim:#333}body{background:#fff}.top nav,.cta,.find,footer nav{display:none}}
`;

export interface PageOptions {
  title: string;
  description: string;
  canonical: string;
  /** Path from this page back to the site root, e.g. "../../". */
  root: string;
  body: string;
  jsonLd?: object[];
}

export function page({ title, description, canonical, root, body, jsonLd = [] }: PageOptions): string {
  const ld = jsonLd.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("\n    ");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#e4e9e8" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#070b0c" media="(prefers-color-scheme: dark)" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(canonical)}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Fiala" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:image" content="${SHARE_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Fiala: peptide library, dose converter and private tracker" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="${root}fiala.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="${root}icons/apple-touch-icon.png" />
    ${ld}
    <link rel="preload" href="${root}fonts/jost.woff2" as="font" type="font/woff2" crossorigin />
    <style>${fontFaces(root)}${STYLE}</style>
    ${analyticsTag()}
  </head>
  <body>
    <main>
      <div class="top"><a class="brand" href="${root}"><img src="${root}icons/icon-192.png" alt="" width="30" height="30" /><span>Fiala</span></a><nav aria-label="Site"><a href="${root}peptides/">Library</a><a href="${root}">Open app</a></nav></div>
${body}
      <footer>
        <p>Fiala is for education and personal record-keeping only and is not medical advice. Many peptides are not approved for human use. Talk to a qualified healthcare professional before using any peptide.</p>
        <p><a href="${root}peptides/">All peptides</a> · <a href="${root}vial-guides/">Mixing guides</a> · <a href="${root}glossary/">Glossary</a> · <a href="${root}">Open the app</a> · <a href="${root}support.html">Help &amp; support</a> · <a href="${root}privacy.html">Privacy</a>${
          SUPPORT_URL ? ` · <a href="${esc(SUPPORT_URL)}" rel="noopener">Support Fiala ♥</a>` : ""
        }</p>
        <p>© ${new Date().getUTCFullYear()} Fiala. All rights reserved.</p>
      </footer>
    </main>
  </body>
</html>
`;
}

export const list = (items: string[]) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;

const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function newsSection(items: NewsItem[]): string {
  if (items.length === 0) return "";
  const rows = items
    .map(
      (n) =>
        `<li>${n.url ? `<a href="${esc(n.url)}" rel="noopener">${esc(n.title)}</a>` : `<strong>${esc(n.title)}</strong>`}<br /><small>${esc(
          [KIND_LABEL[n.kind], n.label, n.source, fmtDate(n.date)].filter(Boolean).join(" · "),
        )}</small></li>`,
    )
    .join("");
  return `
      <section class="card news">
        <h2>Latest research &amp; news</h2>
        <ul>${rows}</ul>
        <p class="muted" style="font-size:.85rem">Picked automatically from PubMed, ClinicalTrials.gov and the FDA, and updated daily. Early, lab and animal studies often don't carry over to people.</p>
      </section>`;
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

const CLASS_ORDER: ResidueClass[] = ["hydrophobic", "polar", "positive", "negative", "special", "modified"];

/** The app's sequence bezel as a still picture: one bead per amino acid, clockwise from the top. */
export function sequenceDial(name: string, { seq, x, note }: PeptideSequence): string {
  const residues = [...seq];
  const n = residues.length;
  const C = 160;
  const R = 124;
  const bead = Math.min(9.5, Math.max(4, ((Math.PI * R) / n) * 0.84));
  const at = (r: number, i: number) => {
    const a = ((i / n) * 360 - 90) * (Math.PI / 180);
    return [C + r * Math.cos(a), C + r * Math.sin(a)].map((v) => v.toFixed(1));
  };
  const beads = residues
    .map((r, i) => {
      const fifth = (i + 1) % 5 === 0;
      const [x1, y1] = at(141, i);
      const [x2, y2] = at(fifth ? 147 : 144, i);
      const [bx, by] = at(R, i);
      const [nx, ny] = at(154, i);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="tick"/>${fifth && n > 9 ? `<text x="${nx}" y="${ny}" class="num">${i + 1}</text>` : ""}<g class="bead r-${RESIDUE_CLASS[r]}"><circle cx="${bx}" cy="${by}" r="${bead.toFixed(1)}"/>${bead > 6.4 ? `<text x="${bx}" y="${by}">${esc(r)}</text>` : ""}</g>`;
    })
    .join("");
  const key = CLASS_ORDER.filter((c) => residues.some((r) => RESIDUE_CLASS[r] === c))
    .map((c) => `<li class="r-${c}"><i></i>${esc(CLASS_LABEL[c])}</li>`)
    .join("");
  return `
      <figure class="dial">
        <svg viewBox="0 0 320 320" role="img" aria-label="${esc(name)}: a chain of ${n} amino acids, drawn as a dial"><circle cx="${C}" cy="${C}" r="136.5" class="track"/><circle cx="${C}" cy="${C}" r="111" class="track"/>${beads}<text x="${C}" y="${C - 8}" class="n">${n}</text><text x="${C}" y="${C + 34}" class="of">AMINO ACIDS</text></svg>
        <ul class="key">${key}</ul>
        <figcaption>${note ? `${esc(note)} ` : ""}Sequence: <code>${esc(seq)}</code>${x ? `, where X is ${esc(x)}` : ""}.</figcaption>
      </figure>`;
}

function specList(p: Peptide): string {
  const stage = researchStage(p);
  const bars = `<span class="bars" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => `<i${i <= stage ? ' class="on"' : ""}></i>`).join("")}</span>`;
  const rows: [string, string][] = [
    ["Status", esc(STATUS_LABEL[p.status])],
    ["Research stage", `${bars}${esc(STAGE_LABEL[stage])}`],
    ["Category", esc(p.category)],
  ];
  if (p.halfLife) rows.push(["Half-life", esc(p.halfLife)]);
  if (p.route) rows.push(["Taken", esc(p.route)]);
  return `<dl class="spec">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
}

/** The next few entries in the category, wrapping round, so every page is linked from several others. */
export function relatedPeptides(p: Peptide, all: Peptide[], count = 6): Peptide[] {
  const peers = all.filter((o) => o.category === p.category).sort((a, b) => a.name.localeCompare(b.name));
  const i = peers.findIndex((o) => o.id === p.id);
  return [...peers.slice(i + 1), ...peers.slice(0, Math.max(i, 0))].slice(0, count);
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function peptidePage(p: Peptide, all: Peptide[], news: NewsItem[] = []): string {
  const root = "../../";
  const title = peptideTitle(p);
  const related = relatedPeptides(p, all);
  const sequence = SEQUENCES[p.id];
  const body = `
      <p class="crumbs"><a href="${root}peptides/">Peptide library</a> › ${esc(p.category)}</p>
      <h1>${esc(p.name)}</h1>
      ${p.aliases.length ? `<p class="muted">Also known as ${esc(p.aliases.join(", "))}</p>` : ""}
      <div class="badges"><span class="badge s-${p.status}">${esc(STATUS_LABEL[p.status])}</span>${p.notPeptide ? `<span class="badge s-not-peptide">Not a peptide</span>` : ""}<span class="badge">${esc(p.category)}</span></div>
      <p class="lead">${esc(p.summary)}</p>
${sequence ? sequenceDial(p.name, sequence) : ""}
      <section class="card"><h2>Specifications</h2>${specList(p)}</section>
      <section class="card"><h2>What people use it for</h2>${list(p.commonUses)}</section>
      <section class="card"><h2>What ${esc(p.name)} does in the body</h2><p>${esc(p.mechanism)}</p></section>
      <section class="card"><h2>Strength of evidence</h2><p>${esc(p.evidence)}</p></section>
      <section class="card"><h2>Look up the evidence</h2><ul>${evidenceLinks(p)
        .map((l) => `<li><a href="${esc(l.url)}" rel="noopener">${esc(l.label)}</a>: ${esc(l.note)}</li>`)
        .join("")}</ul><p class="muted" style="font-size:.88rem">Live searches of official databases. New to the terms? See the <a href="${root}glossary/">glossary</a>.</p></section>
      <section class="card"><h2>Reported side effects &amp; risks</h2>${list(p.sideEffects)}</section>
      <section class="card"><h2>Who should avoid it or take extra care</h2>${list(p.avoidIf)}<p class="muted" style="font-size:.88rem">Not a complete list. Check with a doctor or pharmacist about your own health and medicines.</p></section>
      <section class="card"><h2>Is ${esc(p.name)} approved?</h2><p>${esc(p.regulatory)}</p></section>
      ${p.storage ? `<section class="card"><h2>Storage</h2><p>${esc(p.storage)}</p></section>` : ""}
      ${
        guidesFor(p.id).length
          ? `<section class="card"><h2>Mixing guides</h2><p>How much water to add and what each syringe mark holds, worked out for your own dose:</p><ul class="chips">${guidesFor(p.id)
              .map((g) => `<li><a href="${root}vial-guides/${esc(g.id)}/">${esc(vialLabel(g.vialMg))} vial</a></li>`)
              .join("")}</ul></section>`
          : ""
      }
      ${
        stacksWith(p.id).length
          ? `<section class="card"><h2>Found in these stacks</h2><ul>${stacksWith(p.id)
              .map((s) => `<li><a href="${root}stacks/${esc(s.id)}/">${esc(s.name)}</a>: ${esc(s.summary)}</li>`)
              .join("")}</ul></section>`
          : ""
      }
${newsSection(news)}
      <section class="card cta">
        <h2>Keep track of ${esc(p.name)} privately</h2>
        <p>Fiala is a free app for logging doses, tracking vials and setting reminders. No account, and everything you log stays on your phone.</p>
        <a class="button" href="${root}#/library/${esc(p.id)}">Open ${esc(p.name)} in Fiala</a>
        <a class="button secondary" href="${root}support.html">How to install</a>
      </section>

      <section class="card warn"><strong>Not medical advice.</strong> This page is general education. Talk to a qualified clinician before starting, stopping or changing any treatment.</section>
${
  related.length
    ? `
      <h2 class="cat">More in ${esc(p.category)}</h2>
      <ul class="grid">${related.map((o) => `<li><a href="${root}peptides/${esc(o.id)}/"><strong>${esc(o.name)}</strong><span>${esc(o.summary)}</span></a></li>`).join("")}</ul>
      <p><a href="${root}peptides/#${slug(p.category)}">Everything in ${esc(p.category)}</a></p>`
    : ""
}`;
  return page({
    title,
    description: metaDescription(`${p.name}: ${p.summary} What people use it for, how it works, the evidence, side effects and regulatory status.`),
    canonical: peptidePageUrl(p.id),
    root,
    body,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "MedicalWebPage",
        name: p.name,
        url: peptidePageUrl(p.id),
        description: p.summary,
        inLanguage: "en",
        isPartOf: { "@type": "WebSite", name: "Fiala", url: `${SITE_URL}/` },
        // "Substance", not "Drug": most entries aren't approved medicines.
        about: { "@type": "Substance", name: p.name, ...(p.aliases.length ? { alternateName: p.aliases } : {}) },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Fiala", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Peptide library", item: `${SITE_URL}/peptides/` },
          { "@type": "ListItem", position: 3, name: p.name, item: peptidePageUrl(p.id) },
        ],
      },
    ],
  });
}

/** Filters the index as you type, ignoring hyphens and spaces. Without JavaScript the box stays hidden. */
const FIND_SCRIPT = `(function(){
  var box=document.getElementById("find"),q=document.getElementById("q"),count=document.getElementById("count");
  var norm=function(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,"")};
  var lists=[].map.call(document.querySelectorAll("[data-find]"),function(ul){
    return {ul:ul,head:ul.previousElementSibling,rows:[].map.call(ul.children,function(li){return {li:li,text:norm(li.textContent)}})};
  });
  box.hidden=false;
  q.addEventListener("input",function(){
    var t=norm(q.value),n=0;
    lists.forEach(function(l){
      var any=0;
      l.rows.forEach(function(r){var hit=r.text.indexOf(t)>-1;r.li.hidden=!hit;if(hit)any++});
      l.ul.hidden=l.head.hidden=!any;n+=any;
    });
    count.textContent=t?(n===0?"No matches":n===1?"1 match":n+" matches"):"";
  });
})();`;

export function libraryIndexPage(all: Peptide[]): string {
  const root = "../";
  const sections = CATEGORIES.map((c) => {
    const items = all.filter((p) => p.category === c).sort((a, b) => a.name.localeCompare(b.name));
    return `
      <h2 class="cat" id="${slug(c)}">${esc(c)}</h2>
      <ul class="grid" data-find>${items
        .map((p) => `<li><a href="${p.id}/"><strong>${esc(p.name)}</strong>${p.aliases.length ? ` <span class="aka">· ${esc(p.aliases.join(", "))}</span>` : ""}<span>${esc(p.summary)}</span></a></li>`)
        .join("")}</ul>`;
  }).join("");
  const body = `
      <h1>Peptide library</h1>
      <p class="lead">What ${all.length} common peptides are, what people use them for, how they work in the body, how strong the evidence is, and their side effects and regulatory status.</p>
      <div class="find" id="find" hidden><label for="q">Find a peptide</label><input id="q" type="search" autocomplete="off" placeholder="Name, brand or use" /><p class="count" id="count" role="status"></p></div>
      <ul class="chips swipe">${CATEGORIES.map((c) => `<li><a href="#${slug(c)}">${esc(c)}</a></li>`).join("")}</ul>
      <section class="card cta">
        <p>Fiala is a free, private app to learn about peptides, convert a prescribed dose into syringe units, and log doses, vials and schedules. Nothing leaves your phone.</p>
        <a class="button" href="${root}">Open Fiala</a>
      </section>
${sections}
      <h2 class="cat">Mixing guides</h2>
      <p><a href="${root}vial-guides/">Vial mixing guides</a>: how to mix ${VIAL_GUIDES.length} common vial sizes of ${new Set(VIAL_GUIDES.map((g) => g.peptide.id)).size} peptides and read the syringe at your dose.</p>
      <h2 class="cat">Stacks &amp; blends</h2>
      <ul class="grid">${STACKS.map((st) => `<li><a href="${root}stacks/${esc(st.id)}/"><strong>${esc(st.name)}</strong><span>${esc(st.summary)}</span></a></li>`).join("")}</ul>
      <script>${FIND_SCRIPT}</script>`;
  return page({
    title: "Peptide library: uses, evidence and side effects · Fiala",
    description: metaDescription(`Plain-English guide to ${all.length} peptides including semaglutide, tirzepatide, BPC-157 and TB-500: uses, how they work, evidence, side effects and regulatory status.`),
    canonical: `${SITE_URL}/peptides/`,
    root,
    body,
  });
}

export function stackPage(st: Stack): string {
  const root = "../../";
  const ingredients = st.components.map((c) => componentName(c.peptideId));
  const body = `
      <p class="crumbs"><a href="${root}peptides/">Peptide library</a> › Stacks &amp; blends</p>
      <h1>${esc(st.name)}</h1>
      ${st.aliases.length ? `<p class="muted">Also known as ${esc(st.aliases.join(", "))}</p>` : ""}
      <div class="badges"><span class="badge s-${st.status.tone}">${esc(st.status.label)}</span><span class="badge">${esc(STACK_KIND_LABEL[st.kind])}</span></div>
      <p class="lead">${esc(st.summary)}</p>

      <section class="card"><h2>What's in it</h2><ul>${st.components
        .map((c) => `<li><a href="${root}peptides/${esc(c.peptideId)}/">${esc(componentName(c.peptideId))}</a>: ${esc(c.role)}</li>`)
        .join("")}</ul></section>
      ${
        st.exampleVial
          ? `<section class="card"><h2>Typical vial label</h2><p>${st.exampleVial.totalMg} mg: ${esc(
              st.exampleVial.contents.map((c) => `${c.mg} mg ${componentName(c.peptideId)}`).join(", "),
            )}</p><p class="muted" style="font-size:.88rem">${esc(BLEND_LABEL_NOTE)}</p></section>`
          : ""
      }
      <section class="card"><h2>Why people combine them</h2><p>${esc(st.whyCombined)}</p></section>
      <section class="card"><h2>Strength of evidence</h2><p>${esc(st.evidence)}</p></section>
      <section class="card"><h2>Risks</h2>${list(st.risks)}</section>
      <section class="card"><h2>Regulatory status</h2><p>${esc(st.regulatory)}</p></section>

      <section class="card cta">
        <h2>Track ${esc(st.name)} privately</h2>
        <p>Fiala's free converter handles blends: enter what's in your vial and your prescribed dose of one peptide, and it shows the units to draw and how much of each peptide that draw contains. Everything stays on your phone.</p>
        <a class="button" href="${root}#/stacks/${esc(st.id)}">Open ${esc(st.name)} in Fiala</a>
      </section>

      <section class="card warn"><strong>Not medical advice.</strong> This page is general education. Talk to a qualified clinician before starting, stopping or changing any treatment.</section>`;
  return page({
    title: `${st.name} (${ingredients.join(" + ")}): what's in it, evidence and risks · Fiala`,
    description: metaDescription(`${st.name}: ${st.summary} What's in it, why people combine them, the evidence, risks and regulatory status.`),
    canonical: stackPageUrl(st.id),
    root,
    body,
  });
}

export function glossaryPage(): string {
  const root = "../";
  const terms = sortedGlossary();
  const body = `
      <p class="crumbs"><a href="${root}peptides/">Peptide library</a> › Glossary</p>
      <h1>Peptide glossary</h1>
      <p class="lead">Plain-English meanings of ${terms.length} terms you'll meet when reading about peptides, from reconstitution to U-100 syringes.</p>
${terms
  .map(
    (t) =>
      `      <section class="card" id="${esc(t.id)}"><h2>${esc(t.term)}</h2>${t.aka?.length ? `<p class="muted">Also: ${esc(t.aka.join(", "))}</p>` : ""}<p>${esc(t.definition)}</p></section>`,
  )
  .join("\n")}`;
  return page({
    title: "Peptide glossary: reconstitution, half-life, U-100 and more · Fiala",
    description: metaDescription(`Plain-English glossary of ${terms.length} peptide terms: reconstitution, bacteriostatic water, half-life, U-100 insulin syringes, mcg vs mg, clinical trial phases and more.`),
    canonical: `${SITE_URL}/glossary/`,
    root,
    body,
  });
}

export function sitemap(all: Peptide[]): string {
  const urls = [
    `${SITE_URL}/`,
    `${SITE_URL}/peptides/`,
    ...all.map((p) => peptidePageUrl(p.id)),
    ...STACKS.map((st) => stackPageUrl(st.id)),
    `${SITE_URL}/vial-guides/`,
    ...VIAL_GUIDES.map((g) => vialGuidePageUrl(g.id)),
    `${SITE_URL}/glossary/`,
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
