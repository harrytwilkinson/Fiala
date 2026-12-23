import { Head } from "../components/Calibre";
import { LibraryNav } from "../components/LibraryNav";
import { SequenceSigil } from "../components/Sequence";
import { SEQUENCES } from "../data/sequences";
import { STACKS, STACK_KIND_LABEL, componentName, type Stack } from "../data/stacks";
import { href } from "../lib/router";

export function StackBadges({ stack }: { stack: Stack }) {
  return (
    <>
      <span className={`badge badge-${stack.status.tone}`}>{stack.status.label}</span>
      <span className="badge">{STACK_KIND_LABEL[stack.kind]}</span>
    </>
  );
}

export function StacksPage() {
  return (
    <div className="page">
      <Head label="Library" title="Stacks & blends">
        <div className="cal-count">
          <b>{STACKS.length}</b>
          <span className="cal-label">entries</span>
        </div>
      </Head>
      <LibraryNav active="stacks" />
      <p className="cal-p">
        Combinations people take together, what's in them and what the evidence says. Most pre-mixed blends have never
        been studied as a combination.
      </p>
      <ul className="lib-list">
        {STACKS.map((s) => (
          <li key={s.id}>
            <a className="lib-row stack-row" href={href(`stacks/${s.id}`)}>
              <span className="lib-main">
                <strong>{s.name}</strong>
                <span className="stack-sum">{s.summary}</span>
                <span className="stack-parts">
                  {s.components.map((c) => (
                    <span key={c.peptideId}>
                      <SequenceSigil sequence={SEQUENCES[c.peptideId]} />
                      {componentName(c.peptideId)}
                    </span>
                  ))}
                </span>
              </span>
              <span className={`badge badge-${s.status.tone}`}>{{ approved: "Approved", investigational: "In trials", "research-only": "Research" }[s.status.tone]}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
