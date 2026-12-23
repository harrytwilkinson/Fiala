import { useState } from "react";
import { BackHead } from "../components/Calibre";
import { sortedGlossary } from "../data/glossary";
import { href } from "../lib/router";

export function GlossaryPage() {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const terms = sortedGlossary().filter(
    (t) => !q || t.term.toLowerCase().includes(q) || t.definition.toLowerCase().includes(q) || t.aka?.some((a) => a.toLowerCase().includes(q)),
  );

  return (
    <div className="page">
      <BackHead href={href("library")} back="Library" title="Glossary" />
      <p className="cal-p">Plain-English meanings of the terms used in Fiala.</p>
      <input type="search" className="search" placeholder="Search terms" value={query} onChange={(e) => setQuery(e.target.value)} />
      <dl className="glossary">
        {terms.map((t) => (
          <div key={t.id} id={`term-${t.id}`}>
            <dt>
              {t.term}
              {t.aka?.length ? <span>{t.aka.join(" · ")}</span> : null}
            </dt>
            <dd>{t.definition}</dd>
          </div>
        ))}
        {terms.length === 0 && <p className="muted">No terms match that search.</p>}
      </dl>
    </div>
  );
}
