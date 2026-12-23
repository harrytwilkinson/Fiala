import { useState } from "react";
import { ConverterNav } from "../components/ConverterNav";
import { Head } from "../components/Calibre";
import { SequenceSigil } from "../components/Sequence";
import { SEQUENCES } from "../data/sequences";
import { VIAL_GUIDES, guidesFor, vialLabel, type VialGuide } from "../data/vialGuides";
import { searchItems } from "../lib/search";
import { href } from "../lib/router";

export const GUIDED = [...new Map(VIAL_GUIDES.map((g) => [g.peptide.id, g.peptide])).values()];

/** A peptide and its vial sizes. */
export function GuideRow({ guides }: { guides: VialGuide[] }) {
  return (
    <>
      <SequenceSigil sequence={SEQUENCES[guides[0].peptide.id]} />
      <span className="lib-main">
        <strong>{guides[0].peptide.name}</strong>
        <span className="lib-alias">{guides[0].peptide.aliases.join(" · ") || guides[0].peptide.category}</span>
      </span>
      <div className="chips">
        {guides.map((g) => (
          <a key={g.id} className="chip" aria-label={`${g.peptide.name} ${vialLabel(g.vialMg)} vial`} href={href(`guides/${g.id}`)}>
            {vialLabel(g.vialMg)}
          </a>
        ))}
      </div>
    </>
  );
}

/** Index of vial guides, grouped by peptide. */
export function VialGuidesPage() {
  const [query, setQuery] = useState("");
  const groups = searchItems(GUIDED, query).map((p) => guidesFor(p.id));

  return (
    <div className="page">
      <Head label="Converter" title="Vial guides">
        <div className="cal-count">
          <b>{VIAL_GUIDES.length}</b>
          <span className="cal-label">vial sizes</span>
        </div>
      </Head>
      <ConverterNav active="guides" />
      <p className="cal-p">
        Pick your peptide and the amount on the vial label. Each guide shows how much water to add, what every mark on
        the syringe holds, and how long the vial lasts at your dose.
      </p>
      <input type="search" className="search" placeholder="Search peptides" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search vial guides" />
      {groups.length === 0 && <p className="muted">No guides match. The <a href={href("calculator")}>converter</a> works for any vial.</p>}
      <ul className="lib-list">
        {groups.map((guides) => (
          <li key={guides[0].peptide.id} className="guide-row">
            <GuideRow guides={guides} />
          </li>
        ))}
      </ul>
      <p className="muted small">
        Vial not listed? The <a href={href("calculator")}>converter</a> handles any amount.
      </p>
    </div>
  );
}
