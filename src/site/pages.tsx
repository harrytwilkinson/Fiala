// The website's pages (getfiala.com/peptides/, /vial-guides/ and so on), rendered to plain HTML from the app's own
// screens and stylesheet, so the two can't drift apart. scripts/build-pages.ts writes them into dist/; site.ts and
// islands.tsx bring the search, the dial and the simulator to life in the browser.

import type { ComponentType, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BackHead, Head, Sec, VialMark } from "../components/Calibre";
import { ConverterNav } from "../components/ConverterNav";
import { Icon } from "../components/Icon";
import { LibraryNav } from "../components/LibraryNav";
import { NewsDisclaimer, NewsList } from "../components/NewsList";
import { PeptideDial } from "../components/PeptideDial";
import { TabBar } from "../components/TabBar";
import { VialSimulator } from "../components/VialSimulator";
import { sortedGlossary } from "../data/glossary";
import { CHECKED } from "../data/checked";
import { CATEGORIES, CATEGORY_SHORT, PEPTIDES, type Peptide } from "../data/peptides";
import { SEQUENCES } from "../data/sequences";
import { sourcesFor } from "../data/sources";
import { componentName, type Stack } from "../data/stacks";
import { VIAL_GUIDES, guidesFor, vialLabel, type VialGuide } from "../data/vialGuides";
import type { NewsItem } from "../lib/newsFeed";
import { helpHref, href, openInApp, setSiteRoot } from "../lib/router";
import type { Searchable } from "../lib/search";
import { ANALYTICS_TOKEN, SHARE_IMAGE, SITE_URL, SUPPORT_URL, peptidePageUrl, stackPageUrl, vialGuidePageUrl } from "../lib/site";
import { esc, metaDescription, peptideTitle, relatedPeptides, slug } from "../lib/sitePages";
import { LibraryRow } from "../pages/LibraryPage";
import { PeptideBody, PeptideSpecs, catalogueRef, dialProps } from "../pages/PeptideDetailPage";
import { StackDetailPage } from "../pages/StackDetailPage";
import { StacksPage } from "../pages/StacksPage";
import { VialGuidePage } from "../pages/VialGuidePage";
import { GUIDED, GuideRow } from "../pages/VialGuidesPage";
import libraryChecksText from "./help/library-checks.html?raw";
import privacyText from "./help/privacy.html?raw";
import supportText from "./help/support.html?raw";
import termsText from "./help/terms.html?raw";

/** The app's built files, from Vite's manifest. Paths are relative to the site root. */
export interface SiteAssets {
  css: string[];
  script: string;
  font: string;
}

let assets: SiteAssets = { css: ["assets/app.css"], script: "assets/site.js", font: "assets/jost.woff2" };
export const setSiteAssets = (a: SiteAssets) => {
  assets = a;
};

interface PageOptions {
  title: string;
  description: string;
  /** The page's address, or null for one that search engines shouldn't list. */
  canonical: string | null;
  /** Path from this page back to the site root, e.g. "../../". */
  root: string;
  /** Which of the app's tabs this page belongs to. */
  tab?: string;
  jsonLd?: object[];
}

/** `content` is a function so that every link in it is made after the page's own root is set. */
function page({ title, description, canonical, root, tab, jsonLd = [] }: PageOptions, content: () => ReactNode): string {
  setSiteRoot(root);
  let body: string;
  try {
    body = renderToStaticMarkup(<Frame tab={tab}>{content()}</Frame>);
  } finally {
    setSiteRoot(null);
  }
  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    canonical ? `<link rel="canonical" href="${esc(canonical)}" />` : `<meta name="robots" content="noindex" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="Fiala" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    ...(canonical ? [`<meta property="og:url" content="${esc(canonical)}" />`] : []),
    `<meta property="og:image" content="${SHARE_IMAGE}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="Fiala: peptide library, dose converter and private tracker" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<link rel="icon" href="${root}fiala.svg" type="image/svg+xml" />`,
    `<link rel="apple-touch-icon" href="${root}icons/apple-touch-icon.png" />`,
    ...jsonLd.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`),
    // The same as the app's index.html: paint a chosen light or dark theme before anything loads.
    `<script>try{var t=localStorage.getItem("fiala:theme:v1");if(t==="dark"||t==="light")document.documentElement.style.background=t==="dark"?"#070b0c":"#e4e9e8"}catch(e){}</script>`,
    `<link rel="preload" href="${root}${assets.font}" as="font" type="font/woff2" crossorigin />`,
    ...assets.css.map((f) => `<link rel="stylesheet" href="${root}${f}" />`),
    `<script type="module" src="${root}${assets.script}"></script>`,
  ];
  return `<!doctype html>
<html lang="en" data-root="${root}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#e4e9e8" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#070b0c" media="(prefers-color-scheme: dark)" />
    ${head.join("\n    ")}
  </head>
  <body>${body}</body>
</html>
`;
}

function Frame({ tab, children }: { tab?: string; children: ReactNode }) {
  return (
    <>
      <main>
        <header className="page site-top">
          <div className="cal-top">
            <a className="brand" href={href("")}>
              <VialMark />
              <span>Fiala</span>
            </a>
            <a className="pusher" href={href("")}>
              Open app
            </a>
          </div>
        </header>
        {children}
        <footer className="page site-foot">
          <p className="cal-fine">
            Fiala is for education and personal record-keeping only and is not medical advice. Many peptides are not approved for
            human use. Talk to a qualified healthcare professional before using any peptide.
          </p>
          <p className="cal-links">
            {__FULL__ && (
              <>
                <a href={href("library")}>All peptides</a>
                <a href={href("stacks")}>Stacks</a>
                <a href={href("guides")}>Vial guides</a>
                <a href={href("glossary")}>Glossary</a>
              </>
            )}
            <a href={helpHref("library-checks")}>How we check</a>
            <a href={helpHref("support")}>Help</a>
            <a href={helpHref("privacy")}>Privacy</a>
            {__PLUS__ && <a href={helpHref("terms")}>Terms</a>}
            {__FULL__ && SUPPORT_URL && (
              <a href={SUPPORT_URL} rel="noopener">
                Support Fiala
              </a>
            )}
          </p>
          <p className="cal-fine">© {new Date().getUTCFullYear()} Fiala. All rights reserved.</p>
        </footer>
      </main>
      <TabBar active={tab} />
    </>
  );
}

/** Finished HTML now, a working component once islands.tsx loads. */
function Island<P extends object>({ name, of: Component, props }: { name: "dial" | "vial"; of: ComponentType<P>; props: P }) {
  return (
    <div data-island={name} data-props={JSON.stringify(props)}>
      <Component {...props} />
    </div>
  );
}

const find = (item: Searchable) => ({ "data-find": JSON.stringify(item) });
const Search = ({ label, placeholder }: { label: string; placeholder: string }) => (
  <input type="search" className="search needs-js" autoComplete="off" placeholder={placeholder} aria-label={label} data-find-input="" />
);

function OpenApp({ title, children, path, action }: { title: ReactNode; children: ReactNode; path: string; action: ReactNode }) {
  return (
    <Sec title={title} panel>
      <p className="cal-p">{children}</p>
      <div className="cal-cta">
        <a className="button" href={openInApp(path)}>
          {action}
        </a>
        <a className="button secondary" href={helpHref("support")}>
          How to install
        </a>
      </div>
    </Sec>
  );
}

const FIALA = { "@type": "Organization", name: "Fiala", url: `${SITE_URL}/`, logo: `${SITE_URL}/icons/icon-512.png` };

const crumbs = (...trail: [name: string, url: string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [["Fiala", `${SITE_URL}/`], ...trail].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
});

export function peptidePage(p: Peptide, all: Peptide[], news: NewsItem[] = []): string {
  const related = relatedPeptides(p, all);
  const sequence = SEQUENCES[p.id];
  return page(
    {
      title: peptideTitle(p),
      description: metaDescription(`${p.name}: ${p.summary} What people use it for, how it works, the evidence, side effects and regulatory status.`),
      canonical: peptidePageUrl(p.id),
      root: "../../",
      tab: "library",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "MedicalWebPage",
          name: p.name,
          url: peptidePageUrl(p.id),
          description: p.summary,
          inLanguage: "en",
          isPartOf: { "@type": "WebSite", name: "Fiala", url: `${SITE_URL}/` },
          author: FIALA,
          publisher: FIALA,
          ...(CHECKED[p.id] && { lastReviewed: CHECKED[p.id] }),
          citation: sourcesFor(p).map((s) => ({ "@type": "CreativeWork", name: s.title, url: s.url })),
          // "Substance", not "Drug": most entries aren't approved medicines.
          about: { "@type": "Substance", name: p.name, ...(p.aliases.length ? { alternateName: p.aliases } : {}) },
        },
        crumbs(["Peptide library", `${SITE_URL}/peptides/`], [p.name, peptidePageUrl(p.id)]),
      ],
    },
    () => (
      <div className="page">
        <header className="pep-nav">
          <a className="pep-back" href={href("library")}>
            <Icon name="back" />
            Library
          </a>
          <span className="cal-label">{catalogueRef(p.id)}</span>
        </header>
        <Island name="dial" of={PeptideDial} props={dialProps(p)} />
        <p className="cal-p lead-in">{p.summary}</p>

        <Sec title="Specifications">
          <PeptideSpecs peptide={p} />
          {sequence && (
            <p className="cal-fine">
              Sequence: <code>{sequence.seq}</code>
              {sequence.x && `, where X is ${sequence.x}`}.
            </p>
          )}
        </Sec>
        <PeptideBody peptide={p} sources={sourcesFor(p)} named />
        {news.length > 0 && (
          <Sec title="Latest research & news">
            <NewsList items={news} showPeptides={false} />
            <NewsDisclaimer />
          </Sec>
        )}

        <OpenApp title={<>Keep track of {p.name} privately</>} path={`library/${p.id}`} action="Open in Fiala">
          Fiala is a free app for logging doses, tracking vials and setting reminders. No account, and everything you log stays on
          your phone.
        </OpenApp>

        {related.length > 0 && (
          <Sec title={<>More in {p.category}</>}>
            <ul className="lib-list">
              {related.map((o) => (
                <li key={o.id}>
                  <LibraryRow peptide={o} />
                </li>
              ))}
            </ul>
            <p className="cal-links">
              <a href={`${href("library")}#${slug(p.category)}`}>Everything in {p.category}</a>
            </p>
          </Sec>
        )}
        <p className="cal-fine">
          Educational information only, not medical advice. Talk to a qualified clinician before starting, stopping or changing any
          treatment.
        </p>
      </div>
    ),
  );
}

export function libraryIndexPage(all: Peptide[]): string {
  return page(
    {
      title: "Peptide library: uses, evidence and side effects · Fiala",
      description: metaDescription(
        `Plain-English guide to ${all.length} peptides including semaglutide, tirzepatide, BPC-157 and TB-500: uses, how they work, evidence, side effects and regulatory status.`,
      ),
      canonical: `${SITE_URL}/peptides/`,
      root: "../",
      tab: "library",
      jsonLd: [crumbs(["Peptide library", `${SITE_URL}/peptides/`])],
    },
    () => (
      <div className="page">
        <Head label="Library" title="Peptides">
          <div className="cal-count">
            <b>{all.length}</b>
            <span className="cal-label">entries</span>
          </div>
        </Head>
        <LibraryNav active="peptides" />
        <p className="cal-p">
          What {all.length} common peptides are, what people use them for, how they work in the body, how strong the evidence is, and
          their side effects and regulatory status.
        </p>
        <Search label="Search the library" placeholder="Name, brand or use" />
        <nav className="chips scroll" aria-label="Categories" data-cats="">
          <a className="chip active" href="#all">
            All
          </a>
          {CATEGORIES.map((c) => (
            <a key={c} className="chip" href={`#${slug(c)}`} aria-label={c}>
              {CATEGORY_SHORT[c]}
            </a>
          ))}
        </nav>
        <div className="site-groups" id="all" data-find-list="">
          {CATEGORIES.map((c) => {
            const items = all.filter((p) => p.category === c).sort((a, b) => a.name.localeCompare(b.name));
            return (
              <div key={c} id={slug(c)} data-cat="">
                <Sec title={c} right={<span className="cal-label b">{items.length}</span>}>
                  <ul className="lib-list">
                    {items.map((p) => (
                      <li key={p.id} {...find({ name: p.name, aliases: p.aliases, commonUses: p.commonUses, category: p.category })}>
                        <LibraryRow peptide={p} />
                      </li>
                    ))}
                  </ul>
                </Sec>
              </div>
            );
          })}
        </div>
        <OpenApp title="The app" path="library" action="Open Fiala">
          Fiala is a free, private app to learn about peptides, convert a prescribed dose into syringe units, and log doses, vials and
          schedules. Nothing you log leaves your phone.
        </OpenApp>
      </div>
    ),
  );
}

export function stackPage(st: Stack): string {
  const parts = st.components.map((c) => componentName(c.peptideId));
  return page(
    {
      title: `${st.name} (${parts.join(" + ")}): what's in it, evidence and risks · Fiala`,
      description: metaDescription(`${st.name}: ${st.summary} What's in it, why people combine them, the evidence, risks and regulatory status.`),
      canonical: stackPageUrl(st.id),
      root: "../../",
      tab: "library",
      jsonLd: [crumbs(["Stacks & blends", `${SITE_URL}/stacks/`], [st.name, stackPageUrl(st.id)])],
    },
    () => <StackDetailPage stack={st} />,
  );
}

export const stacksIndexPage = (): string =>
  page(
    {
      title: "Peptide stacks and blends: GLOW, KLOW and more · Fiala",
      description: metaDescription("What's in popular peptide stacks and blends such as GLOW, KLOW and the Wolverine stack, why people combine them, what the evidence says and the risks."),
      canonical: `${SITE_URL}/stacks/`,
      root: "../",
      tab: "library",
      jsonLd: [crumbs(["Stacks & blends", `${SITE_URL}/stacks/`])],
    },
    () => <StacksPage />,
  );

export function vialGuidePage(g: VialGuide): string {
  const { peptide: p, vialMg } = g;
  const label = vialLabel(vialMg);
  return page(
    {
      title: `${p.name} ${label} vial: how much water to add & syringe units · Fiala`,
      description: metaDescription(
        `Mixing a ${label} ${p.name} vial: how much bacteriostatic water to add, what each U-100 syringe unit holds, and a syringe simulator for your own dose.`,
      ),
      canonical: vialGuidePageUrl(g.id),
      root: "../../",
      tab: "calculator",
      jsonLd: [crumbs(["Mixing guides", `${SITE_URL}/vial-guides/`], [p.name, peptidePageUrl(p.id)], [`${label} vial`, vialGuidePageUrl(g.id)])],
    },
    () => (
      <>
        <VialGuidePage
          guide={g}
          simulator={
            <>
              <noscript>
                <p className="cal-note">Turn on JavaScript to use the simulator, or use the mixing table below.</p>
              </noscript>
              <Island name="vial" of={VialSimulator} props={{ peptideId: p.id, vialMg }} />
            </>
          }
        />
        <div className="page">
          <OpenApp title={<>Track your {p.name} vial privately</>} path={`guides/${g.id}`} action="Open in Fiala">
            Fiala is a free app that does this maths for any vial, logs your doses, counts down what's left in each vial and reminds you
            when a dose is due. No account, and everything you log stays on your phone.
          </OpenApp>
        </div>
      </>
    ),
  );
}

export const vialGuidesIndexPage = (): string =>
  page(
    {
      title: "Peptide vial mixing guides: water, strength & syringe units · Fiala",
      description: metaDescription(
        `Mixing guides for ${VIAL_GUIDES.length} common vial sizes of ${GUIDED.length} peptides: how much bacteriostatic water to add, what each U-100 syringe unit holds, and a syringe simulator.`,
      ),
      canonical: `${SITE_URL}/vial-guides/`,
      root: "../",
      tab: "calculator",
      jsonLd: [crumbs(["Mixing guides", `${SITE_URL}/vial-guides/`])],
    },
    () => (
      <div className="page">
        <Head label="Converter" title="Vial guides">
          <div className="cal-count">
            <b>{VIAL_GUIDES.length}</b>
            <span className="cal-label">vial sizes</span>
          </div>
        </Head>
        <ConverterNav active="guides" />
        <p className="cal-p">
          Pick your peptide and the amount on the vial label. Each guide shows how much bacteriostatic water to add, what every mark on
          a U-100 insulin syringe holds, and how long the vial lasts at your dose.
        </p>
        <Search label="Search vial guides" placeholder="Search peptides" />
        <div data-find-list="">
          <ul className="lib-list">
            {[...GUIDED]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => (
                <li key={p.id} className="guide-row" {...find({ name: p.name, aliases: p.aliases, commonUses: p.commonUses, category: p.category })}>
                  <GuideRow guides={guidesFor(p.id)} />
                </li>
              ))}
          </ul>
        </div>
        <p className="cal-fine">
          Vial not listed? The <a href={href("calculator")}>converter</a> handles any amount. These guides only convert units and never
          suggest a dose.
        </p>
      </div>
    ),
  );

export function glossaryPage(): string {
  const terms = sortedGlossary();
  return page(
    {
      title: "Peptide glossary: reconstitution, half-life, U-100 and more · Fiala",
      description: metaDescription(
        `Plain-English glossary of ${terms.length} peptide terms: reconstitution, bacteriostatic water, half-life, U-100 insulin syringes, mcg vs mg, clinical trial phases and more.`,
      ),
      canonical: `${SITE_URL}/glossary/`,
      root: "../",
      tab: "library",
      jsonLd: [crumbs(["Glossary", `${SITE_URL}/glossary/`])],
    },
    () => (
      <div className="page">
        <BackHead href={href("library")} back="Library" title="Peptide glossary" label={`${terms.length} terms`} />
        <p className="cal-p">Plain-English meanings of the terms you'll meet when reading about peptides, from reconstitution to U-100 syringes.</p>
        <Search label="Search the glossary" placeholder="Search terms" />
        <div data-find-list="">
          <dl className="glossary">
            {terms.map((t) => (
              <div key={t.id} id={t.id} {...find({ name: t.term, aliases: t.aka ?? [], commonUses: [t.definition] })}>
                <dt>
                  {t.term}
                  {t.aka?.length ? <span>{t.aka.join(" · ")}</span> : null}
                </dt>
                <dd>{t.definition}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    ),
  );
}

/**
 * The help text for one build flavour. Parts marked converter go where there is no converter, and parts marked plus
 * where there is no Fiala Plus; parts marked website (tips, which the app stores want paid through them) go from every
 * store build; parts marked visits go while visits aren't counted.
 */
export function helpText(
  html: string,
  has: Record<"converter" | "plus" | "website" | "visits", boolean> = { converter: __CONVERTER__, plus: __PLUS__, website: __FULL__, visits: ANALYTICS_TOKEN !== "" },
): string {
  return Object.entries(has).reduce(
    (text, [part, keep]) => text.replace(keep ? new RegExp(`<!--/?${part}-->\\n?`, "g") : new RegExp(`<!--${part}-->[\\s\\S]*?<!--/${part}-->\\n*`, "g"), ""),
    html,
  );
}

const helpPage = (file: string, title: string, label: string, description: string, text: string, tab?: "library"): string =>
  page({ title: `${title} · Fiala`, description, canonical: `${SITE_URL}/${file}`, root: "./", tab }, () => (
    <div className="page">
      <BackHead href={href(tab ?? "")} back={tab ? "Library" : "Fiala"} title={title} label={label} />
      {/* Our own text from src/site/help, not user input. */}
      <div className="prose" dangerouslySetInnerHTML={{ __html: helpText(text) }} />
    </div>
  ));

/** The help pages keep the addresses the app, the app stores and Stripe link to. */
export const helpPages = (): Record<string, string> => ({
  "privacy.html": helpPage("privacy.html", "Privacy Policy", "Effective 24 December 2026", "Fiala privacy policy: your data stays on your device.", privacyText),
  "support.html": helpPage("support.html", "Support", "Help & contact", "Help and support for Fiala: installing, backups, reminders and contact.", supportText),
  "library-checks.html": helpPage(
    "library-checks.html",
    "How the library is written and checked",
    "About the library",
    "Who writes Fiala's peptide library, how its entries are checked against outside sources, and what hasn't been reviewed yet.",
    libraryChecksText.replace("{entries}", String(PEPTIDES.length)),
    "library",
  ),
  // Nothing is for sale where Plus is left out.
  ...(__PLUS__ && {
    "terms.html": helpPage("terms.html", "Terms of Sale", "Effective 23 December 2026", "Fiala Plus terms of sale and refund policy.", termsText),
  }),
});

const ReadingLinks = () => (
  <ul className="list component-list">
    <li>
      <a href={href("library")}>Peptide library</a>
    </li>
    <li>
      <a href={href("stacks")}>Stacks and blends</a>
    </li>
    <li>
      <a href={href("guides")}>Vial mixing guides</a>
    </li>
    <li>
      <a href={href("glossary")}>Glossary</a>
    </li>
  </ul>
);

/** 404.html: GitHub Pages shows it at any address that doesn't exist, however deep, so its links start from the top. */
export const notFoundPage = (): string =>
  page({ title: "Page not found · Fiala", description: "There's no page at this address on Fiala.", canonical: null, root: "/" }, () => (
    <div className="page">
      <Head label="404" title="Page not found" />
      <p className="cal-p">There's no page at this address. The link may be old, or have a typing mistake in it.</p>
      <Sec title="Try one of these">
        <ReadingLinks />
      </Sec>
      <div className="cal-cta">
        <a className="button" href={href("")}>
          Open Fiala
        </a>
        <a className="button secondary" href={helpHref("support")}>
          Help
        </a>
      </div>
    </div>
  ));

/** The app's own page is empty until its script runs, so say so, and point to the pages that work without one. */
export function withNoScript(appPage: string): string {
  const root = '<div id="root"></div>';
  if (!appPage.includes(root)) throw new Error("[pages] index.html has no root element to put the no-JavaScript message after");
  setSiteRoot("./");
  try {
    const message = renderToStaticMarkup(
      <noscript>
        <main>
          <div className="page">
            <Head label="Peptide library, converter and tracker" title="Fiala" />
            <p className="cal-p">The Fiala app needs JavaScript, which is turned off in this browser. You can read these pages without it.</p>
            <ReadingLinks />
          </div>
        </main>
      </noscript>,
    );
    return appPage.replace(root, `${root}\n    ${message}`);
  } finally {
    setSiteRoot(null);
  }
}
